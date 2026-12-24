/* ============================================================
   MAPA · 3D
   WebGL 2 puro, sem biblioteca externa, para funcionar offline. Lê os mesmos dados do 2D
   (D.room, D.objs, D.tables) e refaz a cena sempre que algo muda.
   Eixos: x = x da planta, z = y da planta, y = altura. Unidade: metro.
   ============================================================ */
const M3 = (() => {
  let gl, P, PS, bufs = [], fbo, tex, itex, isrc = '', need = true, sig = '', ok = null, on = false, raf = 0;
  const C = { a: -.55, e: .82, r: 24, t: [7, .4, 9], init: false };
  const MI = { liso: 0, madeira: 1, marmore: 2, ladrilho: 3, tecido: 4, couro: 4, vidro: 5, metal: 6, pedra: 7, tijolo: 8, carpete: 4, cimento: 7, luz: 9 };

  /* ---------- malhas ---------- */
  let A, G;                                                              /* opacos e transparentes */
  const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => Math.pow(v / 255, 2.2)) };
  function tri(m, a, b, c, n, col, mt) { const o = mt === 5 ? G : A; [a, b, c].forEach((p, i) => { const q = m.p(p), k = m.n(Array.isArray(n[0]) ? n[i] : n); o.push(q[0], q[1], q[2], k[0], k[1], k[2], col[0], col[1], col[2], mt) }) }
  const quad = (m, a, b, c, d, n, col, mt) => { tri(m, a, b, c, n, col, mt); tri(m, a, c, d, n, col, mt) };
  const frame = (x, z, r, y = 0) => { const c = Math.cos(r * DEG), s = Math.sin(r * DEG); return { p: v => [x + v[0] * c - v[2] * s, y + v[1], z + v[0] * s + v[2] * c], n: v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c] } };
  const sub = (m, x, z, r, y = 0) => { const f = frame(x, z, r, y); return { p: v => m.p(f.p(v)), n: v => m.n(f.n(v)) } };
  function box(m, x, y, z, w, h, d, c, mt = 0) {                          /* x,z centro; y base */
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h;
    quad(m, [a, t, e], [a, t, f], [b, t, f], [b, t, e], [0, 1, 0], c, mt); if (y > .02) quad(m, [a, y, e], [b, y, e], [b, y, f], [a, y, f], [0, -1, 0], c, mt);
    quad(m, [a, y, f], [b, y, f], [b, t, f], [a, t, f], [0, 0, 1], c, mt); quad(m, [b, y, e], [a, y, e], [a, t, e], [b, t, e], [0, 0, -1], c, mt); quad(m, [b, y, f], [b, y, e], [b, t, e], [b, t, f], [1, 0, 0], c, mt); quad(m, [a, y, e], [a, y, f], [a, t, f], [a, t, e], [-1, 0, 0], c, mt)
  }
  function cyl(m, x, y, z, r0, r1, h, c, mt = 0, sz = 1, n = 20, cap = 1) { /* sz achata no eixo z (oval) */
    for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), t = y + h, N = [[ca, 0, sa / sz], [cb, 0, sb / sz]].map(v => { const l = Math.hypot(...v); return v.map(q => q / l) }); const p0 = [x + ca * r0, y, z + sa * r0 * sz], p1 = [x + cb * r0, y, z + sb * r0 * sz], q0 = [x + ca * r1, t, z + sa * r1 * sz], q1 = [x + cb * r1, t, z + sb * r1 * sz]; tri(m, p0, q1, p1, [N[0], N[1], N[1]], c, mt); tri(m, p0, q0, q1, [N[0], N[0], N[1]], c, mt); if (cap) { tri(m, [x, t, z], q1, q0, [0, 1, 0], c, mt); if (y > .02) tri(m, [x, y, z], p0, p1, [0, -1, 0], c, mt) } }
  }
  function ball(m, x, y, z, rx, ry, rz, c, mt = 0, n = 10, k = 7) { const v = (i, j) => { const a = i / n * 6.28318, b = j / k * Math.PI; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)] }, pt = q => [x + q[0] * rx, y + q[1] * ry, z + q[2] * rz]; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = v(i, j), b = v(i + 1, j), d = v(i + 1, j + 1), e = v(i, j + 1); tri(m, pt(a), pt(b), pt(d), [a, b, d], c, mt); tri(m, pt(a), pt(d), pt(e), [a, d, e], c, mt) } }
  function prism(m, ps, y, h, c, mt = 0) { const n = ps.length; let ar = 0; ps.forEach((p, i) => { const q = ps[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1] }); if (ar < 0) ps = [...ps].reverse(); for (let i = 1; i < n - 1; i++) tri(m, [ps[0][0], y + h, ps[0][1]], [ps[i + 1][0], y + h, ps[i + 1][1]], [ps[i][0], y + h, ps[i][1]], [0, 1, 0], c, mt); if (h > .02) ps.forEach((p, i) => { const q = ps[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; quad(m, [p[0], y, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], [q[0], y, q[1]], [dz / l, 0, -dx / l], c, mt) }) }
  const rpoly = (w, d, r, n = 5) => { const o = []; r = Math.min(r, w / 2 - .001, d / 2 - .001);[[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([a, b, q]) => { for (let i = 0; i <= n; i++) { const t = (q + i / n) * Math.PI / 2; o.push([a * (w / 2 - r) + Math.cos(t) * r, b * (d / 2 - r) + Math.sin(t) * r]) } }); return o };
  const slab = (m, o, y, h, c, mt) => cur(o) ? cyl(m, 0, y, 0, o.w / 2, o.w / 2, h, c, mt, o.d / o.w, 32) : prism(m, isT(o) ? rpoly(o.w, o.d, o.sh === 'soft' ? Math.min(o.w, o.d) * .28 : .03) : o.q === 'round' ? rpoly(o.w, o.d, Math.min(o.w, o.d) * .25) : lpoly(o), y, h, c, mt);
  const dk = (c, f) => c.map(v => v * f), lt = (c, f) => c.map(v => v + (1 - v) * f);
  const WOOD = hex('#5f3f28'), BR = hex('#b08d4a'), DARK = hex('#2c2b2a'), CREAM = hex('#ece6d8'), LEAF = hex('#4d8a5c'), GLASS = hex('#cfe6ee');

  /* ---------- móveis ---------- */
  function chair(m, cs, col, mt = 4) {                                   /* encosto em −z */
    const w = K[cs].w, d = K[cs].d; if (cs === 'banqueta') { cyl(m, 0, 0, 0, .17, .17, .02, DARK, 6, 1, 14); cyl(m, 0, .02, 0, .025, .025, .66, DARK, 6, 1, 8); cyl(m, 0, .68, 0, .18, .18, .07, col, mt, 1, 16); return }
    if (cs === 'poltrona') { box(m, 0, .1, .02, w * .9, .24, d * .86, dk(col, .8), mt); box(m, 0, .34, .07, w * .62, .1, d * .72, lt(col, .12), mt); box(m, 0, .3, -d / 2 + .09, w * .88, .5, .16, col, mt);[-1, 1].forEach(s => { box(m, s * (w / 2 - .08), .3, .03, .14, .28, d * .84, col, mt);[-1, 1].forEach(q => box(m, s * w * .36, 0, q * d * .32, .04, .1, .04, WOOD, 1)) }); return }
    const l = dk(col, .75);[-1, 1].forEach(s => { box(m, s * (w / 2 - .035), 0, d / 2 - .06, .035, .43, .035, l, 1); box(m, s * (w / 2 - .035), 0, -d / 2 + .04, .035, .88, .035, l, 1) }); prism(sub(m, 0, .01, 0), rpoly(w - .02, d - .05, .05, 3), .43, .05, lt(col, .15), mt); box(m, 0, .7, -d / 2 + .04, w - .07, .15, .025, col, 1); box(m, 0, .56, -d / 2 + .04, w - .07, .05, .02, col, 1)
  }
  function sofa(m, w, d, col, mt = 4) { const n = Math.max(1, Math.round(w / .7)), a = Math.min(.17, w * .12), iw = w - 2 * a; box(m, 0, .08, 0, w, .22, d, dk(col, .75), mt); for (let i = 0; i < n; i++) { const x = -iw / 2 + (i + .5) * iw / n; box(m, x, .3, d * .08, iw / n - .02, .14, d * .78, lt(col, .1), mt); box(m, x, .42, -d / 2 + .24, iw / n - .04, .32, .14, lt(col, .06), mt) } box(m, 0, .3, -d / 2 + .09, w, .5, .17, col, mt);[-1, 1].forEach(s => box(m, s * (w / 2 - a / 2), .3, 0, a, .28, d, col, mt)) }
  function table(t) {
    const all = members(t); all.forEach(o => {
      const m = frame(o.x, o.y, o.r || 0), c = hex(colOf(o)), mt = MI[matOf(o)] ?? 0, h = o.h || .75, cc = hex(o.cc || (o.cs === 'poltrona' ? '#7f8f84' : o.cs === 'banqueta' ? '#7a4630' : '#9a6a41')), so = o.sofa || ''; slab(m, o, h - .045, .045, c, mt);
      const lg = mt === 5 || mt === 2 || mt === 6 ? DARK : dk(c, .6), lm = mt === 1 ? 1 : 6, w = o.w, d = o.d; if (cur(o) || Math.max(w, d) < 1) { const r = Math.min(w, d) * .3, n = w > 1.7 ? 2 : 1; for (let i = 0; i < n; i++) { const x = n > 1 ? (i - .5) * w * .5 : 0; cyl(m, x, 0, 0, r, r * .85, .03, lg, lm, 1, 18); cyl(m, x, .03, 0, .045, .04, h - .08, lg, lm, 1, 10) } } else { const k = w > 2.4 ? [-1, 0, 1] : [-1, 1]; k.forEach(s => [-1, 1].forEach(q => box(m, s * (w / 2 - .08), 0, q * (d / 2 - .08), .06, h - .045, .06, lg, lm))); box(m, 0, h - .13, 0, w - .2, .08, d - .2, lg, lm) }
      const vis = chVis(o, all).filter(q => !so.includes(q.s)); vis.forEach(q => chair(sub(m, q.x, q.y, q.r), o.cs || 'cadeira', cc, o.cs === 'cadeira' || !o.cs ? 1 : 4));[...so].forEach(k => { const L1 = 'tb'.includes(k) ? w : d, r = { t: 0, r: 90, b: 180, l: 270 }[k], y = ('tb'.includes(k) ? d : w) / 2 + .3; sofa(sub(sub(m, 0, 0, r), 0, -y, 0), L1, .62, hex(o.cc || '#8c4a3b')) });
      vis.forEach(q => { const f = .62, x = q.x * f, z = q.y * f; if (Math.min(w, d) >= .6) { cyl(m, x, h, z, .125, .13, .012, CREAM, 2, 1, 16) } }); if (Math.min(w, d) > .55) { cyl(m, 0, h, 0, .035, .03, .09, GLASS, 5, 1, 10); cyl(m, 0, h, 0, .022, .022, .05, hex('#ffd9a0'), 9, 1, 8) }
    })
  }
  function obj(o, walls) {
    const m = frame(o.x, o.y, o.r || 0), c = hex(colOf(o)), mt = MI[matOf(o)] ?? 0, w = o.w, d = o.d, h = o.h, k = o.k;
    switch (k) {
      case 'cadeira': case 'poltrona': case 'banqueta': { const s = { p: v => m.p([v[0] * w / K[k].w, v[1] * h / K[k].h, v[2] * d / K[k].d]), n: m.n }; return chair(s, k, c, k === 'cadeira' ? 1 : 4) }
      case 'sofa': return sofa(m, w, d, c, mt); case 'banco': box(m, 0, h - .06, 0, w, .06, d, c, mt); return [-1, 1].forEach(s => box(m, s * (w / 2 - .12), 0, 0, .06, h - .06, d * .85, dk(c, .7), mt)); case 'assento': box(m, 0, 0, 0, w * .8, h * .35, d * .8, dk(c, .6), 1); return slab(m, o, h * .35, h * .65, c, mt);
      case 'divisoria': { const n = Math.max(1, Math.round(w / .8)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; box(m, x, .12, 0, w / n - .06, h - .2, .025, lt(c, .35), 4) } for (let i = 0; i <= n; i++) box(m, -w / 2 + i * w / n, 0, 0, .05, h, .06, c, mt); box(m, 0, h - .06, 0, w, .06, .06, c, mt); return }
      case 'porta': case 'portad': { const n = k === 'portad' ? 2 : 1, H = Math.min(h, D.room.h), f = dk(c, .6); [-1, 1].forEach(s => box(m, s * (w / 2 - .02), 0, 0, .05, H, d + .04, f, 1)); box(m, 0, H, 0, w, .05, d + .04, f, 1); for (let i = 0; i < n; i++) { const s = n === 2 ? (i ? 1 : -1) : -1, lw = w / n - .03, q = sub(m, s * (w / 2 - .03), d / 2, s < 0 ? 72 : -72 + 180); box(q, lw / 2, 0, 0, lw, H - .03, .04, c, mt); box(q, lw - .1, 1, 0, .1, .03, .12, BR, 6) } return }
      case 'janela': { const y = .9, H = Math.min(h, D.room.h - y - .2); box(m, 0, y, 0, w, H, .02, GLASS, 5);[-1, 0, 1].forEach(s => box(m, s * (w / 2 - .02), y, 0, .04, H, .06, CREAM, 0)); box(m, 0, y - .04, .02, w + .06, .04, d + .08, CREAM, 0); box(m, 0, y + H - .02, 0, w, .04, .06, CREAM, 0); return }
      case 'coluna': slab(m, o, 0, Math.min(h, low() ? 1.1 : 99), c, mt); return slab(m, { ...o, w: w * 1.2, d: d * 1.2 }, 0, .12, dk(c, .9), mt);
      case 'escada': { const n = Math.max(3, Math.round(d / .28)); for (let i = 0; i < n; i++) box(m, 0, 0, d / 2 - (i + .5) * d / n, w, h * (i + 1) / n, d / n, c, mt); return }
      case 'balcao': slab(m, { ...o, w: w - .06, d: d - .06 }, 0, h - .05, c, mt); return slab(m, o, h - .05, .05, CREAM, 2);
      case 'bar': { box(m, 0, 0, d / 2 - .3, w - .06, h - .05, .5, c, mt); box(m, 0, h - .05, d / 2 - .3, w, .05, .62, lt(c, .5), 2); box(m, 0, 0, -d / 2 + .15, w, 2.1, .06, dk(c, .7), mt);[.8, 1.25, 1.7].forEach((y, r) => { box(m, 0, y, -d / 2 + .26, w - .1, .03, .24, c, mt); const n = Math.floor(w / .24); for (let i = 0; i < n; i++) if ((i * 7 + r * 3) % 5) cyl(m, -w / 2 + .15 + i * .24, y + .03, -d / 2 + .26, .035, .02, .24 + (i * 3 + r) % 3 * .03, hex(['#3f7d5a', '#a3473b', '#c3a25d', '#d8e2e4', '#5b3a24'][(i + r * 2) % 5]), 6, 1, 8) }); return }
      case 'buffet': case 'mbuffet': { box(m, 0, 0, 0, w - .04, h - .04, d - .04, c, mt); box(m, 0, h - .04, 0, w, .04, d, lt(c, .4), 2); const n = Math.max(2, Math.round(w / .6)); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; if (i % 2) { cyl(m, x, h, 0, .05, .16, .12, CREAM, 2, 1, 14); ball(m, x, h + .12, 0, .13, .06, .13, hex(['#c65a3b', '#7ba05b', '#e0b04a'][i % 3]), 4, 8, 5) } else { box(m, x, h, 0, w / n * .72, .1, d * .5, hex('#c9ced1'), 6); cyl(m, x, h + .1, 0, w / n * .3, w / n * .12, .13, hex('#d8dcde'), 6, d * .5 / (w / n * .72), 16) } } return }
      case 'aparador': box(m, 0, .12, 0, w, h - .12, d, c, mt);[-1, 1].forEach(s => [-1, 1].forEach(q => box(m, s * (w / 2 - .05), 0, q * (d / 2 - .05), .04, .12, .04, DARK, 6)));[-1, 0, 1].forEach(s => { box(m, s * w / 3, .18, d / 2 + .005, w / 3 - .03, h - .26, .02, lt(c, .12), mt); box(m, s * w / 3, h * .6, d / 2 + .02, .12, .02, .02, BR, 6) }); cyl(m, -w / 3, h, 0, .05, .08, .2, CREAM, 2, 1, 12); return ball(m, -w / 3, h + .28, 0, .12, .13, .12, LEAF, 4, 8, 6);
      case 'estacao': box(m, 0, .06, 0, w, h - .06, d, c, mt);[.3, .6].forEach(y => box(m, 0, h * y, d / 2 + .004, w - .06, .015, .01, DARK, 6)); box(m, -w * .22, h, 0, w * .35, .05, d * .6, hex('#d8dcde'), 6); return [0, 1, 2].forEach(i => cyl(m, w * (.1 + i * .13), h, 0, .04, .045, .1, CREAM, 2, 1, 10));
      case 'carrinho': [.18, h * .55, h - .12].forEach(y => box(m, 0, y, 0, w * .9, .025, d, lt(c, .2), mt));[-1, 1].forEach(s => [-1, 1].forEach(q => { box(m, s * w * .42, .08, q * (d / 2 - .03), .025, h - .08, .025, c, 6); cyl(m, s * w * .42, 0, q * (d / 2 - .03), .04, .04, .08, DARK, 0, 1, 10) })); return box(m, w / 2, h - .05, 0, .03, .03, d, c, 6);
      case 'bebidas': box(m, 0, 0, 0, w, h - .04, d, c, mt); box(m, 0, h - .04, 0, w + .03, .04, d + .03, CREAM, 2); box(m, -w * .27, h, 0, w * .32, .36, d * .6, DARK, 6); return [0, 1, 2].forEach(i => { cyl(m, w * (.03 + i * .17), h, 0, .065, .065, .28, [hex('#e7b04a'), hex('#c65a3b'), hex('#cfe6ee')][i], 5, 1, 12); cyl(m, w * (.03 + i * .17), h + .28, 0, .06, .02, .04, hex('#c9ced1'), 6, 1, 12) });
      case 'planta': { const r = Math.min(w, d) / 2; cyl(m, 0, 0, 0, r * .45, r * .62, h * .26, hex('#b9785a'), 7, 1, 16); cyl(m, 0, h * .2, 0, .03, .02, h * .35, WOOD, 1, 1, 8); for (let i = 0; i < 11; i++) { const a = i * 2.4, y = h * (.45 + i * .045), q = r * (.62 - Math.abs(i - 4) * .05); ball(m, Math.cos(a) * q * .7, y, Math.sin(a) * q * .7, r * .44, h * .1, r * .44, dk(c, .75 + i % 3 * .18), 4, 7, 5) } return }
      case 'vaso': cyl(m, 0, 0, 0, w * .28, w * .5, h * .55, c, mt, d / w, 18, 0); cyl(m, 0, h * .55, 0, w * .5, w * .26, h * .3, c, mt, d / w, 18); return ball(m, 0, h * 1.02, 0, w * .42, h * .2, w * .42, LEAF, 4, 8, 6);
      case 'tapete': return slab(m, o, .008, .012, c, 4); case 'luminaria': { const y = Math.max(1.9, D.room.h - 1.2); if (low()) return; cyl(m, 0, y + h * .7, 0, .008, .008, D.room.h - y - h * .7, DARK, 6, 1, 6); cyl(m, 0, y, 0, w / 2, w * .16, h * .7, c, mt, 1, 20, 0); return ball(m, 0, y + .08, 0, .07, .07, .07, hex('#ffe2b0'), 9, 8, 6) }
      case 'quadro': { const y = 1.35; box(m, 0, y, 0, w, h, Math.max(.03, d), c, mt);[-1, 1].forEach(s => { box(m, 0, y + .06, s * (Math.max(.03, d) / 2 + .003), w - .12, h - .12, .004, CREAM, 0); box(m, -w * .12, y + h * .2, s * (Math.max(.03, d) / 2 + .006), w * .35, h * .35, .004, hex('#7f8f84'), 4) }); return }
      case 'objeto': slab(m, o, 0, h * .4, CREAM, 2); ball(m, 0, h * .58, 0, w * .26, h * .19, w * .26, c, mt, 14, 10); return ball(m, w * .06, h * .84, 0, w * .17, h * .15, w * .17, c, mt, 14, 10);
      case 'cozinha': case 'banheiro': return slab(m, o, .003, .004, CREAM, 3); case 'recorte': return slab(m, o, .004, .006, hex('#8c9196'), 0); case 'texto': return;
      default: if (K[k].flat) { const g = lt(c, .25), y = .006 + zi(o) * .002; if (cur(o)) { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; box(m, Math.cos(a) * (w / 2 - .06), y, Math.sin(a) * (d / 2 - .06), .07, .004, .07, g, 0) } } else if (!o.q || o.q === 'rect' || o.q === 'round') { [-1, 1].forEach(s => { box(m, 0, y, s * (d / 2 - .09), w - .16, .004, .035, g, 0); box(m, s * (w / 2 - .09), y, 0, .035, .004, d - .16, g, 0) }) } else slab(m, o, y, .004, lt(c, .5), 0) }
    }
  }
  const low = () => !!S.low;
  function wall(w, ops, h, c, mt) {                                      /* parede com vãos de porta e janela */
    const m = frame(w.x, w.y, w.r || 0), H = Math.min(h, low() ? 1 : 99); wallSegs(w, ops).forEach(s => box(m, (s[0] + s[1]) / 2, 0, 0, s[1] - s[0], H, w.d, c, mt));
    ops.forEach(o => { const x = onWall(w, o); if (x === null) return; const top = o.k === 'janela' ? .9 + Math.min(o.h, D.room.h - 1.1) : Math.min(o.h, D.room.h) + .05; if (o.k === 'janela') box(m, x, 0, 0, o.w, Math.min(.86, H), w.d, c, mt); if (H > top) box(m, x, top, 0, o.w, H - top, w.d, c, mt) })
  }

  /* ---------- cena ---------- */
  function build() {
    const R1 = D.room, ops = D.objs.filter(o => ['porta', 'portad', 'janela'].includes(o.k)), out = []; bufs.forEach(b => { gl.deleteBuffer(b.b); gl.deleteVertexArray(b.v) }); bufs = [];
    const up = (a, x = {}) => { if (!a.length) return; const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);[[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(q => { gl.enableVertexAttribArray(q[0]); gl.vertexAttribPointer(q[0], q[1], gl.FLOAT, false, 40, q[2]) }); bufs.push({ v, b, n: a.length / 10, ...x }) };
    A = []; G = []; const id = frame(0, 0, 0), fc = hex(R1.fc || FLOORS[R1.fm][1]); box(id, R1.w / 2, -.12, R1.l / 2, R1.w, .12, R1.l, fc, R1.fm === 'madeira' ? 1.5 : MI[R1.fm]); box(id, R1.w / 2, -.14, R1.l / 2, R1.w + 60, .01, R1.l + 60, hex('#d9d6cf'), 10);
    const wc = hex(R1.wc || '#e6e0d4'); D.objs.forEach(o => { if (o.k === 'parede') wall(o, ops, o.h, hex(o.c || R1.wc || '#e6e0d4'), MI[o.m] ?? 0); else if (!(o.k === 'janela' && low())) obj(o) }); D.tables.forEach(table);
    if (V.ed) (S.sel || []).map(byU).filter(Boolean).forEach(o => { const b = aabb(o), g = .06, c = hex('#2f6fdc'), e = .05, y = .015;[[b.x0 - g, b.y0 - g, b.x1 + g, b.y0 - g + e], [b.x0 - g, b.y1 + g - e, b.x1 + g, b.y1 + g], [b.x0 - g, b.y0 - g, b.x0 - g + e, b.y1 + g], [b.x1 + g - e, b.y0 - g, b.x1 + g, b.y1 + g]].forEach(q => box(id, (q[0] + q[2]) / 2, y, (q[1] + q[3]) / 2, q[2] - q[0], .02, q[3] - q[1], c, 9)) }); up(A);
    const gl0 = G; if (R1.per) perim().forEach(p => { A = []; G = []; wall(p, ops, R1.h, wc, 0); up(A, { e: p.e }) }); G = gl0; up(G, { t: 1 }); need = false
  }
  /* ---------- matrizes ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++)for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++)s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s } return o };
  const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const look = (e, c, u) => { const z = nrm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = nrm(crs(u, z)), y = crs(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]) };
  const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]) }, ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
  const eye = () => [C.t[0] + C.r * Math.cos(C.e) * Math.sin(C.a), C.t[1] + C.r * Math.sin(C.e), C.t[2] + C.r * Math.cos(C.e) * Math.cos(C.a)];
  const FOV = .72; let VP = null, EY = null;
  const cv = () => $('#gl');
  function camM() { const c = cv(), as = c.clientWidth / Math.max(1, c.clientHeight); EY = eye(); const u = C.e > 1.55 ? [-Math.sin(C.a), 0, -Math.cos(C.a)] : [0, 1, 0]; VP = mul(persp(FOV, as, .1, 400), look(EY, C.t, u)); return VP }
  const proj = p => { const v = [0, 1, 2, 3].map(j => VP[j] * p[0] + VP[4 + j] * p[1] + VP[8 + j] * p[2] + VP[12 + j]), c = cv(); return v[3] <= 0 ? null : [(v[0] / v[3] + 1) / 2 * c.clientWidth, (1 - v[1] / v[3]) / 2 * c.clientHeight, v[3]] };

  /* ---------- sombreadores ---------- */
  const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in float m;
uniform mat4 vp,sp;out vec3 P,N,C;out vec4 S;flat out float T;void main(){P=p;N=n;C=c;T=m;S=sp*vec4(p+n*.03,1.);gl_Position=vp*vec4(p,1.);}`;
  const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 P,N,C;in vec4 S;flat in float T;uniform vec3 e,l;uniform vec2 rm;uniform sampler2DShadow sh;uniform sampler2D im;uniform float io;out vec4 o;
float h(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}
float ns(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float ln(float v,float w){float a=abs(fract(v-.5)-.5);float d=fwidth(v);return (1.-smoothstep(w,w+d*1.2,a))*clamp(1.2-d*3.,0.,1.);}
void main(){vec3 n=normalize(N),c=C,v=normalize(e-P);float sp=.08,sh2=18.,al=1.;vec3 an=abs(n);vec2 q=an.y>.6?P.xz:an.x>an.z?P.zy:P.xy;float fd=clamp(1.-length(e-P)/60.,0.,1.);
if(T>9.5){c=mix(vec3(.72,.71,.69),vec3(.86,.86,.85),smoothstep(10.,45.,length(P.xz-rm*.5)));}
else if(T>8.5){o=vec4(pow(min(c*1.25,vec3(1.)),vec3(1./2.2)),1.);return;}
else if(T>7.5){float r=floor(q.y/.08);vec2 b=vec2(q.x/.24+mod(r,2.)*.5,q.y/.08);c*=.85+.25*h(floor(b));c=mix(c,vec3(.6),max(ln(b.x,.03),ln(b.y,.07)));}
else if(T>6.5){c*=.86+.22*ns(q*9.)+.08*ns(q*40.);}
else if(T>5.5){sp=.7;sh2=60.;c*=.92;}
else if(T>4.5){sp=.8;sh2=90.;al=.28;}
else if(T>3.5){c*=.9+.16*ns(q*70.)*fd;sp=.02;}
else if(T>2.5){vec2 b=q/.4;c*=.96+.06*h(floor(b));c=mix(c,c*.72,max(ln(b.x,.012),ln(b.y,.012)));sp=.25;sh2=40.;}
else if(T>1.8){float w=ns(q*1.6+ns(q*4.)*2.2);c=mix(c,c*.72,smoothstep(.47,.5,w)*(1.-smoothstep(.5,.54,w))*.55);sp=.45;sh2=70.;}
else if(T>1.2){float r=floor(q.y/.16);float x=q.x/1.6+h(vec2(r,3.))*7.;c*=.84+.26*h(vec2(floor(x),r));c*=.94+.1*ns(vec2(q.x*2.5,q.y*38.));c=mix(c,c*.55,max(ln(q.y/.16,.02),ln(x,.0025))*.8);sp=.22;sh2=34.;}
else if(T>.5){c*=.88+.18*ns(vec2(q.x*3.,q.y*34.));sp=.18;sh2=30.;}
if(io>0.&&n.y>.9&&P.y>-.01&&P.y<.0005&&T<9.){c=mix(c,pow(texture(im,P.xz/rm).rgb,vec3(2.2))*.86,io);sp=.03;}
vec3 s=S.xyz/S.w*.5+.5;float k=0.;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)k+=texture(sh,vec3(s.xy+vec2(i,j)/2048.,s.z-.0012));k/=9.;}else k=1.;
float d=max(dot(n,l),0.)*k;vec3 H=normalize(l+v);float g=pow(max(dot(n,H),0.),sh2)*sp*k;float fr=pow(1.-max(dot(n,v),0.),4.)*sp*.5;
vec3 a=mix(vec3(.36,.33,.3),vec3(.62,.66,.72),n.y*.5+.5);a*=.82+.18*smoothstep(0.,.5,P.y+step(.9,n.y));
vec3 r=c*(a*.62+vec3(1.02,.92,.79)*d)+vec3(1.,.96,.9)*g+vec3(.7,.75,.8)*fr;r=r*(2.51*r+.03)/(r*(2.43*r+.59)+.14);o=vec4(pow(clamp(r*1.06,0.,1.),vec3(1./2.2)),T>4.5&&T<5.5?clamp(al+g+fr,0.,.9):1.);if(o.a<1.)o.rgb*=o.a;}`;
  const VS2 = `#version 300 es
layout(location=0) in vec3 p;uniform mat4 vp;void main(){gl_Position=vp*vec4(p,1.);}`, FS2 = `#version 300 es
precision mediump float;void main(){}`;
  function prog(a, b) { const p = gl.createProgram();[[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const q = gl.getActiveUniform(p, i).name; u[q] = gl.getUniformLocation(p, q) } return { p, u } }
  function init() {
    const c = cv(); if (gl && gl.canvas === c) return true; bufs = []; itex = null; isrc = ''; gl = c.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: true }); if (!gl) return false;
    P = prog(VS, FS); PS = prog(VS2, FS2); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);[[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(q => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]));
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); need = true; bind(c); c.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; sig = '' }); c.addEventListener('webglcontextrestored', () => { if (on) sync() }); return true
  }
  function photo() {                                                     /* imagem da planta aplicada no piso */
    if (!itex) { itex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, itex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); isrc = '' } if (!D.fbg || D.fbg.src === isrc) return; const s = isrc = D.fbg.src, im = new Image(), t = itex; t.ok = false; im.onload = () => { if (isrc !== s || !gl || itex !== t) return; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); t.ok = true; draw() }; im.src = s
  }
  function paint() {
    if (!on || !gl || !cv()) return; if (need) build(); const c = cv(), dp = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * dp), h = Math.round(c.clientHeight * dp); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h } camM(); const R1 = D.room, sz = Math.hypot(R1.w, R1.l) / 2 + 1.5, ct = [R1.w / 2, 0, R1.l / 2], L1 = nrm([-.45, 1, .38]), sp = mul(ortho(sz, 1, 80), look([ct[0] + L1[0] * 40, L1[1] * 40, ct[2] + L1[2] * 40], ct, [0, 1, 0]));
    const hid = b => b.e !== undefined && (b.e === 0 ? EY[2] < 0 : b.e === 1 ? EY[0] > R1.w : b.e === 2 ? EY[2] > R1.l : EY[0] < 0);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.vp, false, sp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); bufs.forEach(b => { if (b.t || b.e !== undefined) return; gl.bindVertexArray(b.v); gl.drawArrays(gl.TRIANGLES, 0, b.n) }); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(.93, .93, .925, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.vp, false, VP); gl.uniformMatrix4fv(P.u.sp, false, sp); gl.uniform3fv(P.u.e, EY); gl.uniform3fv(P.u.l, L1); gl.uniform2f(P.u.rm, R1.w, R1.l); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.sh, 0); photo(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, itex); gl.uniform1i(P.u.im, 1); gl.uniform1f(P.u.io, D.fbg && isrc === D.fbg.src && itex.ok ? +D.fbg.op : 0); gl.activeTexture(gl.TEXTURE0);
    bufs.forEach(b => { if (b.t || hid(b)) return; gl.bindVertexArray(b.v); gl.drawArrays(gl.TRIANGLES, 0, b.n) }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); bufs.forEach(b => { if (!b.t) return; gl.bindVertexArray(b.v); gl.drawArrays(gl.TRIANGLES, 0, b.n) }); gl.depthMask(true); labels()
  }
  function labels() { const el = $('#lb3'), z = []; if (!el) return; [...el.children].forEach(b => { const t = byU(+b.dataset.u); if (!t) return; const p = proj([t.x, (t.h || .75) + .38, t.y]); if (!p) { b.style.display = 'none'; return } b.style.display = ''; b.style.transform = `translate(-50%,-50%) translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; b.style.zIndex = Math.round(1000 - p[2] * 8); b.style.opacity = '' }) }
  const draw = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; paint() }) };
  function cam(k) { const R1 = D.room, c = cv(), as = c.clientWidth / Math.max(1, c.clientHeight), t = Math.tan(FOV / 2); C.t = [R1.w / 2, .3, R1.l / 2]; if (k === 'sup') { C.a = 0; C.e = 1.5706; C.r = Math.max(R1.l / 2 / t, R1.w / 2 / t / as) * 1.12 + 1 } else if (k === 'lat') { C.a = 0; C.e = .2; C.t[1] = 1; C.r = R1.l / 2 + Math.max(R1.w / 2 / t / as, 4) * 1.05 } else { C.a = as < 1 ? -.35 : -.6; C.e = as < 1 ? .95 : .72; C.r = Math.max(Math.hypot(R1.w, R1.l) / 2 / t / as * .92, Math.hypot(R1.w, R1.l * .8) / 2 / t * 1.14) } C.init = true; draw() }
  function sync() {
    on = true; const el = $('#lb3'); try { if (ok === false || !init()) throw 0 } catch (e) { ok = false; console.error(e); el.innerHTML = '<div class="no3">Este navegador não consegue mostrar o 3D. A planta 2D continua funcionando.</div>'; return }
    const s = JSON.stringify([D.room, D.objs, D.tables.map(layT), V.ed && S.sel, S.low]); if (s !== sig) { sig = s; need = true } const key = D.proj + D.room.w + '|' + D.room.l; if (!C.init || C.key !== key) { C.key = key; cam('persp') }
    el.innerHTML = D.tables.filter(t => V.ed || S.area === 'Todas' || !S.area || t.area === S.area).map(t => { const c = S.sect ? secOf(t).c : V.ed ? '#2e2b27' : STC[status(t)]; return `<button data-u="${t.u}" class="${V.ed && S.sel.includes(t.u) ? 'on' : ''}" style="background:${c}" aria-label="Mesa ${esc(t.id)}, ${L[status(t)]}">${esc(t.id)}</button>` }).join(''); draw()
  }
  function bind(c) {
    const Pt = new Map(); let g = null, pin = null; const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }, pan = (dx, dy) => { const s = C.r * .0013, ca = Math.cos(C.a), sa = Math.sin(C.a); C.t[0] = clamp(C.t[0] - (dx * ca + dy * sa) * s, -3, D.room.w + 3); C.t[2] = clamp(C.t[2] + (dx * sa - dy * ca) * s, -3, D.room.l + 3) }, zm = f => C.r = clamp(C.r * f, 2, 160);
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); Pt.set(e.pointerId, at(e)); window.dg = 1; if (Pt.size === 2) { const [a, b] = [...Pt.values()]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; g = null } else if (Pt.size === 1) g = { p: at(e), b: e.button || (e.shiftKey ? 2 : 0), s: at(e) } });
    c.addEventListener('pointermove', e => { if (!Pt.has(e.pointerId)) return; const p = at(e); Pt.set(e.pointerId, p); if (pin && Pt.size >= 2) { const [a, b] = [...Pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; zm(pin.d / d); pan(m[0] - pin.c[0], m[1] - pin.c[1]); pin = { d, c: m }; return draw() } if (!g) return; if (!g.mv && Math.hypot(p[0] - g.s[0], p[1] - g.s[1]) < 6) return; g.mv = 1; const dx = p[0] - g.p[0], dy = p[1] - g.p[1]; g.p = p; if (g.b) pan(dx, dy); else { C.a -= dx * .006; C.e = clamp(C.e + dy * .005, .04, 1.5706) } draw() });
    const up = e => { Pt.delete(e.pointerId); if (!Pt.size) { window.dg = 0; pin = null } if (g && !g.mv && e.type === 'pointerup' && V.ed) { const u = hit(at(e)); if (u) pick2([u], e.shiftKey || S.multi); else S.sel = []; mapUpdate() } g = null }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('wheel', e => { e.preventDefault(); zm(Math.exp(clamp(e.deltaY, -120, 120) * .0016)); draw() }, { passive: false });
  }
  /* raio da câmera contra a caixa de cada item */
  function hit(p) {
    const c = cv(), as = c.clientWidth / c.clientHeight, t = Math.tan(FOV / 2), x = (p[0] / c.clientWidth * 2 - 1) * t * as, y = (1 - p[1] / c.clientHeight * 2) * t, f = nrm([C.t[0] - EY[0], C.t[1] - EY[1], C.t[2] - EY[2]]), u0 = C.e > 1.55 ? [-Math.sin(C.a), 0, -Math.cos(C.a)] : [0, 1, 0], r = nrm(crs(f, u0)), u = crs(r, f), d = nrm([0, 1, 2].map(i => f[i] + r[i] * x + u[i] * y)); let best = null, bd = 1e9;
    items().filter(o => zi(o) !== 0 && o.k !== 'texto').forEach(o => { const a = toL(o, EY[0], EY[2]), v = rot(d[0], d[2], -(o.r || 0)), pd = isT(o) ? .3 : .03, y0 = o.k === 'luminaria' ? D.room.h - 1.2 : o.k === 'quadro' ? 1.35 : o.k === 'janela' ? .9 : 0, lo = [-o.w / 2 - pd, y0, -o.d / 2 - pd], hi = [o.w / 2 + pd, y0 + Math.max(.03, low() ? Math.min(o.h, 1) : o.h), o.d / 2 + pd], O = [a[0], EY[1], a[1]], Q = [v[0], d[1], v[1]]; let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(Q[i]) < 1e-7) { if (O[i] < lo[i] || O[i] > hi[i]) return; continue } let m = (lo[i] - O[i]) / Q[i], n = (hi[i] - O[i]) / Q[i]; if (m > n) [m, n] = [n, m]; t0 = Math.max(t0, m); t1 = Math.min(t1, n) } if (t0 <= t1 && t0 < bd) { bd = t0; best = o.u } }); return best
  }
  document.addEventListener('click', e => { const b = e.target.closest('#lb3 button'); if (!b) return; const u = +b.dataset.u; if (V.ed) { pick2([u], e.shiftKey || S.multi); mapUpdate() } else openTable(byU(u).id) });
  return { sync, draw, cam, stop() { on = false }, shot() { paint(); return cv() }, get tris() { return bufs.reduce((s, b) => s + b.n / 3, 0) } }
})();
