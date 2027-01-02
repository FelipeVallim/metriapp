/* ============================================================
   MAPA · MESAS E CLIENTES
   Liga o mapa ao Customer Relation Manager. A mesa ocupada aponta para uma reserva "Na casa" (occ.resId):
   concluir a visita em qualquer tela libera a mesa, e liberar a mesa conclui a visita.
   ============================================================ */
const L = { free: 'Disponível', reserved: 'Reservada', occupied: 'Ocupada', waiting: 'Aguardando atendimento', bill: 'Aguardando conta', cleaning: 'Em limpeza', blocked: 'Bloqueada' };
const tb = id => D.tables.find(t => t.id === id), tabOf = r => D.tables.find(t => t.occ && t.occ.resId === r.id);
/* reservas da mesa ainda por vir, em ordem; a mesa fica azul no mapa a partir de 2 horas antes */
const resT = t => actR(t.id).filter(r => r.status === 'confirmada' && r.ts + durR(r) > now()).sort((a, b) => a.ts - b.ts), livre = t => Math.max(now(), t.occ.since + (t.occ.est || D.est) * M);
const status = t => t.blk && !t.occ ? 'blocked' : t.occ ? t.occ.st || 'occupied' : t.clean ? 'cleaning' : resT(t).some(r => r.ts - now() < 120 * M) ? 'reserved' : 'free';
const mmss = ms => { const s = Math.floor(Math.max(0, ms) / 1e3), h = Math.floor(s / 3600); return (h ? h + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) };
/* solta as mesas de quem já concluiu, cancelou ou foi removido */
function syncT() { (D.tables || []).forEach(t => { if (!t.occ) return; const r = D.res.find(x => x.id === t.occ.resId); if (!r || r.status !== 'chegou') { t.occ = null; t.clean = true } else { t.occ.name = r.name; t.occ.party = r.party } }) }
const mapBusy = () => !!$('#mw') && !!(S.sheet || S.chk || S.tool && S.tool !== 'sel');
const mapBack = () => { if (S.sheet) S.sheet = null; else if (S.chk) S.chk = S.hl = null; else { S.tool = 'sel'; S.ruler = null } mapUpdate() };
const sizeMap = () => { const n = $('#nv'), s = document.documentElement.style; s.setProperty('--hh', $('header').offsetHeight + 'px'); s.setProperty('--nh', (getComputedStyle(n).position === 'fixed' ? n.offsetHeight : 0) + 'px') };
function vMapa() { sizeMap(); document.body.classList.toggle('noed', !boss()); if (!boss()) S.mode = 'op'; if (!$('#mw') || S.tab === 'mapa' && $('#hm')) mapMount(); mapUpdate(!!window.mapSoft) }

const toSeat = () => D.res.filter(r => ds(r.ts) === today() && ACT.includes(r.status) && !tabOf(r)).sort((a, b) => a.ts - b.ts);
function seatR(t, r) { if (r.table) { r.table = t.id; delete r.tj } t.occ = { name: r.name, party: r.party, since: now(), est: r.dur || D.est, resId: r.id, guestId: r.guestId }; t.clean = false; if (r.status !== 'chegou') { r.status = 'chegou'; r.at = now() } toast(r.name + ' na mesa ' + tnames(t)) }
function openTable(id) {
  const t = tb(id); if (!t) return; const s = status(t), o = t.occ, r = o && D.res.find(x => x.id === o.resId), g = o && G(o.guestId), kv = (a, b) => `<span>${a}<b>${b}</b></span>`;
  const stb = (k, on) => `<button class="stc ${on ? 'on' : ''}" style="--c:${STC[k]}" data-a="mstat" data-id="${esc(id)}" data-v="${k}" aria-pressed="${on}">${L[k]}</button>`, near = D.tables.filter(x => x !== t && !x.occ && !x.blk).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)), ops = near.map(x => `<option value="${esc(x.id)}">${esc(tnames(x))} · ${x.seats} lug.</option>`).join('');
  let h = `<h3>Mesa ${esc(tnames(t))}${t.n ? ' · ' + esc(t.n) : ''}</h3><p class="mu">${L[s]} · ${pl(t.seats, 'lugar', 'lugares')} · ${esc(t.area)}${t.vip ? ' · VIP' : ''}${t.acc ? ' · Acessível' : ''}</p><div class="stg">${o ? stb('occupied', s === 'occupied') + stb('waiting', s === 'waiting') + stb('bill', s === 'bill') : stb('free', s === 'free' || s === 'reserved') + stb('cleaning', s === 'cleaning') + stb('blocked', s === 'blocked')}</div>`;
  /* reservas da mesa: as de hoje sempre aparecem; as dos outros dias vêm depois */
  const hj = D.res.filter(x => x.table === t.id && ds(x.ts) === today() && !['cancelada', 'nao'].includes(x.status)).sort((a, b) => a.ts - b.ts), px = resT(t).filter(x => ds(x.ts) > today());
  const li = (x, d) => `<div class="li"><div class="lk"><b>${d ? br(ds(x.ts)).slice(0, 5) + ', ' : ''}${hm(x.ts)} às ${hm(x.ts + durR(x))} · ${esc(x.name)}</b><span class="mu">${pl(x.party, 'pessoa', 'pessoas')} · ${RL[x.status]}${x.notes ? ' · ' + esc(x.notes) : ''}</span></div>${ACT.includes(x.status) ? `<button class="btn sm" data-a="editres" data-id="${x.id}">Editar</button>` : ''}</div>`;
  h += `<h4 class="sec" style="margin-top:16px">Reservas de hoje${hj.length ? ` <span class="ct">${hj.length}</span>` : ''}</h4>${hj.map(x => li(x)).join('') || '<p class="mu">Nenhuma reserva para hoje nesta mesa.</p>'}${px.length ? `<h4 class="sec" style="margin-top:16px">Próximos dias</h4>${px.slice(0, 6).map(x => li(x, 1)).join('')}${px.length > 6 ? `<p class="mu">E mais ${px.length - 6}.</p>` : ''}` : ''}`;
  if (!t.blk) h += `<button class="btn p big1" data-a="mres" data-id="${esc(id)}">Fazer reserva</button>`;
  if (o) h += `<div class="kvm">${kv('Pessoas', o.party)}${kv('Sentou às', hm(o.since))}<span>Tempo<b class="tm" data-s="${o.since}">${mmss(now() - o.since)}</b></span></div><div class="card"><b>${esc(o.name)}</b>${g ? `<p class="mu">${tier(g)} · ${pl(g.visits.length, 'visita', 'visitas')}${g.prefs.length ? ' · Gosta de: ' + esc(g.prefs.join(', ')) : ''}</p>${g.diet ? `<p class="hint al">Restrição alimentar: ${esc(g.diet)}</p>` : ''}` : ''}${r && ((r.req || []).length || r.notes) ? `<p class="mu">${esc([...(r.req || []), r.notes].filter(Boolean).join(' · '))}</p>` : ''}${g ? `<div class="acts"><button class="btn sm" data-a="guest" data-id="${g.id}">Ver cliente</button></div>` : ''}</div><button class="btn g big1" data-a="mfree" data-id="${esc(id)}">Liberar mesa e concluir visita</button>${ops ? `<label for="mv">Trocar de mesa</label><div class="row nw"><select id="mv">${ops}</select><button class="btn" data-a="mmove" data-id="${esc(id)}">Trocar</button></div>` : ''}`;
  else if (t.blk) h += '<p>Mesa bloqueada. Toque em Disponível para voltar a usar.</p>'; else {
    const l = toSeat().sort((a, b) => (b.table === t.id) - (a.table === t.id)); h += `<h4 class="sec" style="margin-top:16px">Quem vai sentar?</h4>${l.map(x => `<div class="li"><div class="lk"><b>${hm(x.ts)} · ${esc(x.name)}</b><span class="mu">${x.table ? esc(mesaT(x)) + ' · ' : ''}${pl(x.party, 'pessoa', 'pessoas')} · ${RL[x.status]}${x.party > t.seats ? ' · <span class="ovr">mais que os lugares</span>' : ''}</span></div><button class="btn g sm" data-a="mseat" data-id="${x.id}" data-v="${esc(id)}">Sentar</button></div>`).join('') || '<p class="mu">Nenhuma reserva de hoje esperando mesa.</p>'}<details class="seat"><summary>Cliente sem reserva</summary><label for="s_n">Nome</label><input id="s_n" maxlength="120"><div class="g2"><div><label for="s_t">Telefone (opcional)</label><input id="s_t" type="tel"></div><div><label for="s_p">Pessoas</label><input id="s_p" type="number" min="1" max="60" value="${Math.min(2, t.seats)}"></div></div><div class="acts"><button class="btn g" data-a="mwalk" data-id="${esc(id)}">Sentar</button></div></details>`
  }
  if (boss() && !t.blk && (t.parts || ops)) h += `<label for="jn">Juntar mesas</label><div class="row nw">${t.parts && t.parts.length ? `<button class="btn" data-a="mspl" data-id="${esc(id)}">Separar</button>` : ''}${ops ? `<select id="jn">${ops}</select><button class="btn" data-a="mjoin" data-id="${esc(id)}">Juntar</button>` : ''}</div>`;
  openM(h + `<div class="acts" style="margin-top:14px"><button class="btn" data-a="close">Fechar</button>${boss() ? bt('editT', 'Editar no mapa', esc(id)) : ''}</div>`)
}
Object.assign(ACTS, {
  tbl: openTable,
  mres: id => { const t = tb(id), q = 15 * M, l = resT(t); let ts = Math.ceil(Math.max(now() + 60 * M, t.occ ? livre(t) : 0) / q) * q; l.forEach(r => { if (clash(r, { ts, dur: D.est })) ts = Math.ceil((r.ts + durR(r)) / q) * q }); resForm(null, null, '', ts, id) },
  mstat: (id, v) => { const t = tb(id); if (t.occ) v === 'occupied' ? delete t.occ.st : t.occ.st = v; else { t.blk = v === 'blocked'; t.clean = v === 'cleaning' } render(); openTable(id) },
  mseat: (id, v) => { const t = tb(v), r = D.res.find(x => x.id == id); if (!t || t.occ || !r) return; seatR(t, r); closeM(); render() },
  mwalk: id => {
    const t = tb(id), n = val('s_n'), ph = val('s_t'), p = +val('s_p'); if (!n) return toast('Informe o nome'); if (ph && tel(ph).length < 8) return toast('Telefone inválido'); if (!(p >= 1 && p <= 60)) return toast('Número de pessoas entre 1 e 60');
    const g = ph ? findG(ph) || newG(n, ph) : null, r = { id: nid(), rid: RID, name: g ? g.name : n, phone: ph, party: p, ts: now(), at: now(), dur: D.est, req: [], notes: '', guestId: g ? g.id : null, status: 'chegou' }; D.res.push(r); seatR(t, r); closeM(); render()
  },
  mfree: id => { const t = tb(id); finish(t.occ.resId); closeM(); render() },
  mmove: id => { const a = tb(id), b = tb(val('mv')); if (!b || b.occ) return; b.occ = a.occ; b.clean = false; const r = D.res.find(x => x.id === b.occ.resId); if (r && r.table) { r.table = b.id; delete r.tj } a.occ = null; a.clean = true; toast(b.occ.name + ' foi para a mesa ' + tnames(b)); closeM(); render() },
  mjoin: id => { if (ed(() => joinT(tb(id), tb(val('jn')))) === false) return; render(); openTable(id) },
  mspl: id => { if (ed(() => splitT(tb(id)).length > 0) === false) return; render(); openTable(id) }
});
BOSS.push('mjoin', 'mspl');
addEventListener('resize', () => { if ($('#mw') && !A.lock) sizeMap() });
setInterval(() => document.querySelectorAll('.tm').forEach(e => e.textContent = mmss(now() - e.dataset.s)), 1000);
/* o toque que abre a ficha da mesa não pode clicar também no que apareceu embaixo do dedo */
document.addEventListener('click', e => { if (V.tap && e.timeStamp - V.tap < 400 && !e.target.closest('#mw')) { e.stopImmediatePropagation(); e.preventDefault() } V.tap = 0 }, true);
/* backup: o mapa dele entra em uso e os salvos se somam aos deste aparelho; nenhum mapa daqui é apagado */
function restMapas(o) {
  const igualA = (m, ps) => ps.some(p => p.mapa && igual(p.mapa, m));
  if (o.mapa) { if (igual(layNow(), o.mapa)) { layPut(o.mapa); secFix(); HU.length = HR.length = 0; const c = projCur(); if (c) D.room.n = c.nome } else { const ps = projGet(), id = 'p' + now(), n = nomeLivre(o.mapa.room.n || 'Mapa do backup', ps); if (projSet([...ps, { id, nome: n, em: now(), vs: [] }]) && layOpen({ ...o.mapa, v: 2 }, id)) D.room.n = n; else projSet(ps) } }
  const ps = projGet(); (o.mapas || []).forEach((m, i) => { if (!igualA(m.mapa, ps) && !igual(layNow(), m.mapa)) ps.push({ id: 'p' + (now() + i + 1), nome: nomeLivre(m.nome, ps), em: m.em, mapa: { ...m.mapa, v: 2 }, vs: [] }) }); if (!projSet(ps)) toast('Faltou espaço para os mapas salvos do backup');
}
