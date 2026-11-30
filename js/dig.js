/* Cave Evil digital – spawns, wandering monsters, excavation / collapse, hire & subdue (rules p.14-15, 20-22, 25-27) */
(function (root) {
'use strict';
const CE = root.CE;
const { key, nb, dist, TILES } = CE;

/* ---------- positions ---------- */
const protectedHex = (S, k) => { const h = S.map.h[k]; return !!(h && (h.steel || h.lair != null || h.pit)); };
CE.openFree = (S, k) => { const h = S.map.h[k]; return h && h.o && !h.pit && !CE.groupsAt(S, k).length; };
CE.hexAtDist = function (S, origin, n, opt) {
  opt = opt || {}; let ring = CE.ring(origin, n).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit);
  if (!ring.length) { // nearest open hex to the ring
    let best = null, bd = 1e9; for (const k in S.map.h) { const h = S.map.h[k]; if (!h.o || h.pit) continue; const dd = Math.abs(dist(origin, k) - n); if (dd < bd) { bd = dd; best = [k]; } else if (dd === bd) best.push(k); }
    ring = best || [origin];
  }
  const free = ring.filter(k => !CE.groupsAt(S, k).length); const pool = free.length ? free : ring;
  return opt.all ? pool : pool[CE.rnd(S, pool.length) - 1];
};
CE.hexCands = (S, origin, n) => CE.hexAtDist(S, origin, n, { all: true });
CE.nearestPit = function (S, from, which) {
  const pits = which === 'throne' ? S.throne : [S.map.pit].concat(S.throne);
  return pits.slice().sort((a, b) => dist(from, a) - dist(from, b))[0];
};
CE.necroPos = (S, p) => { const g = Object.values(S.groups).find(x => x.owner === p && x.slot === 'N' && x.cards.some(u => CE.def(S, u).kind === 'necro')) || Object.values(S.groups).find(x => x.owner === p && x.cards.some(u => CE.def(S, u).kind === 'necro')); return g ? g.pos : S.lair[p].crystal; };

/* ---------- wandering monsters ---------- */
/* a wandering squad that ended up on a space occupied by another group (e.g. a rebel that could not walk away) steps to the nearest free space */
CE.unstack = function (S, w) {
  if (!S.groups[w.id] || !w.pos || !CE.groupsAt(S, w.pos).some(o => o.id !== w.id)) return;
  for (let r = 1; r <= 6; r++) { const c = CE.ring(w.pos, r).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length); if (c.length) { w.pos = c[CE.rnd(S, c.length) - 1]; return; } }
};
CE.placeWild = function (S, uids, pos, opt) {
  opt = opt || {}; const creatures = uids.filter(u => CE.isCreature(S, u)); const rest = uids.filter(u => !CE.isCreature(S, u));
  let target = pos;
  const here = CE.groupsAt(S, pos);
  const pl = here.find(g => g.owner >= 0);
  const wild = here.find(g => g.owner < 0 && !g.prot);
  let gid = null;
  if (wild && CE.fits(S, wild.cards.concat(creatures))) { wild.cards = wild.cards.concat(creatures); gid = wild.id; }
  else {
    let spot = target; const h = S.map.h[spot];
    // wandering monsters never share a space with another group: first a free neighbour, then one holding a wild squad they can join, then the nearest free space
    const isFree = (k) => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length;
    const farFree = () => { for (let r = 1; r <= 5; r++) { const c = CE.ring(pos, r).filter(isFree); if (c.length) return c[CE.rnd(S, c.length) - 1]; } return null; };
    if (pl || (here.length && !wild) || (wild && !CE.fits(S, wild.cards.concat(creatures)))) {
      const cand = nb(pos).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).some(g => g.owner >= 0));
      const free = cand.filter(k => !CE.groupsAt(S, k).length);
      const joinK = cand.find(k => CE.groupsAt(S, k).some(g => g.owner < 0 && !g.prot && !g.inert && CE.fits(S, g.cards.concat(creatures))));
      spot = wild && !pl ? (free.length ? free[CE.rnd(S, free.length) - 1] : (joinK || farFree() || pos)) : (free[0] || joinK || farFree() || cand[0] || pos);
    }
    const jw = CE.groupsAt(S, spot).find(g => g.owner < 0 && !g.prot && !g.inert && CE.fits(S, g.cards.concat(creatures)));
    if (jw && spot !== pos) { jw.cards = jw.cards.concat(creatures); gid = jw.id; }
    else gid = CE.newGroup(S, { owner: -1, slot: null, pos: spot, cards: creatures, wm: true });
    target = spot;
  }
  const g = S.groups[gid]; rest.forEach(u => CE.floorCard(S, g.pos, u)); CE.ev(S, { t: 'spawn', pos: g.pos });
  return g;
};
CE.freshWildLetter = (S) => { S.wl = ((S.wl || 0) % 15) + 1; return 'ABCDEFGHKLMNOPQ'[S.wl - 1]; };

/* ---------- spawn rolls (rules p.4, 25-27) ---------- */
CE.drawNonEvent = function (S, deckK, o) {
  let guard = 0, u; do { u = CE.drawConj(S, deckK, true); if (u == null) break; if (CE.def(S, u).kind === 'event') { CE.boxed(S, u); u = null; } } while (u == null && guard++ < 200); return u;
};
CE.spawnRoll = function (S, pos, o) {
  o = o || {}; const t = CE.d(S, 4); const out = { res: null, card: null };
  if (t <= 3) { const n = CE.d(S, 4); const r = [0, 0, 0]; r[t - 1] = n; out.res = r; CE.spawnPut(S, r, null, pos, o); }
  else { const dk = ['b', 'c', 's', 'a'][CE.d(S, 4) - 1]; const u = CE.drawNonEvent(S, dk, o); out.card = u; CE.spawnPut(S, null, u, pos, o); }
  return out;
};
CE.spawnPut = function (S, res, card, pos, o) {
  if (res) { if (o.toGroup && S.groups[o.toGroup]) { const g = S.groups[o.toGroup]; for (let i = 0; i < 3; i++) g.res[i] += res[i]; } else CE.floorRes(S, pos, res); }
  if (card != null) { const k = CE.def(S, card).kind; const at = o.cardAt || pos; if (k === 'creature') CE.placeWild(S, [card], at); else CE.floorCard(S, at, card); CE.log(S, 'Aparece ' + CE.def(S, card).name + '.', { shade: [at] }); }
  if (res && !o.toGroup) CE.log(S, 'Aparecen recursos en el foso.', { shade: [pos] });
};
CE.spawnCardFromDeck = function (S, deckK, pos, creatureOnly) {
  let u, guard = 0; do { u = CE.drawConj(S, deckK, true); if (u == null) break; const k = CE.def(S, u).kind; if (k === 'event' || (creatureOnly && k !== 'creature')) { CE.boxed(S, u); u = null; } } while (u == null && guard++ < 300);
  if (u != null) CE.spawnPut(S, null, u, pos, {}); return u;
};

/* ---------- excavation ---------- */
CE.digSpeed = function (S, g, withFlank) {
  let s = 0; const cr = CE.creatures(S, g);
  cr.forEach(u => { s += CE.excSpeed(S, u); });
  if (g.claw && g.claw.n > 0) cr.forEach(u => { if (!CE.excSpeed(S, u)) s += 1; });   // Giant Claw: non-excavator creatures can excavate (+1 speed)
  if (g.sledge === S.turnNo && s < 4) s = 4;   // Black Iron Sledge: instant excavation / collapse
  if (s > 0) for (const u of CE.items(S, g)) { const d = CE.def(S, u); const m = d.text.match(/\+(\d) excavat/i); if (m && d.kind === 'item') s += +m[1]; }
  if (withFlank && S.opts.adv) Object.values(S.groups).filter(o => o.owner === g.owner && o.id !== g.id && CE.isAdj(o.pos, g.pos) && CE.canAct(S, o) && !o.dig).forEach(o => { s += CE.digSpeed(S, o, false); });
  return s;
};
CE.canDigAt = function (S, g, mode) {
  if (mode === 'excavate') return nb(g.pos).some(k => { const h = S.map.h[k]; return !(h && h.o) && !(h && (h.steel || h.lair != null)); });
  return nb(g.pos).some(k => { const h = S.map.h[k]; return h && h.o && !h.pit && h.lair == null && h.crystal == null; });
};
CE.placements = function (S, g, type, mode, o) {
  o = o || {}; const T = TILES[type]; const out = []; const seen = new Set();
  const anchors = nb(g.pos).filter(k => { const h = S.map.h[k]; if (mode === 'excavate') return !(h && h.o) && !(h && (h.steel || h.lair != null)); return h && h.o && !h.pit && h.lair == null && h.crystal == null; });
  const mirs = T.chiral || type === 'alcove' ? [false, true] : [false];
  for (const an of anchors) for (let rot = 0; rot < 6; rot++) for (const mir of mirs) for (let ci = 0; ci < T.c.length; ci++) {
    const cells = CE.placeShape(type, an, rot, mir, ci);
    let ok = true; for (const k of cells) { const h = S.map.h[k]; if (h && (h.steel || h.lair != null || h.pit || h.crystal != null)) { ok = false; break; } }
    if (!ok) continue;
    if (!cells.includes(an)) continue;
    if (mode === 'excavate' && T.pit) { const pi = T.c.findIndex(c => c[0] === T.pit[0] && c[1] === T.pit[1]); if (pi >= 0 && CE.groupsAt(S, cells[pi]).some(x => x.owner >= 0)) continue; }   // a Spawn Pit may not land on a player squad
    const sig = cells.slice().sort().join('|'); if (seen.has(sig)) continue; seen.add(sig);
    // do not entomb the squad (a tile placed on top of its own hex while collapsing is allowed only if hex is not the squad's)
    if (mode === 'collapse' && cells.includes(g.pos)) continue;
    out.push({ cells, rot, mir, ci, an });
  }
  return out;
};
CE.scorePlacement = function (S, p, pl, mode) {
  // heuristic used by AI and for the default ghost: toward the Pit / enemy lair for excavation, away from own lair for collapse
  const fo = CE.foes(S, p); const ek = (fo.length ? fo.map(e => S.lair[e].crystal).sort((a, b) => CE.dist(a, CE.necroPos(S, p) || '0,0') - CE.dist(b, CE.necroPos(S, p) || '0,0'))[0] : S.map.pit);
  let s = 0; pl.cells.forEach(k => { const h = S.map.h[k]; if (!h || !h.o) s += 1; s -= 0.15 * dist(k, mode === 'excavate' ? ek : S.map.pit) * 0.1; });
  return s;
};
CE.applyTile = function (S, type, cells, mode, owner, pitCell) {
  if (mode === 'collapse') {
    cells.forEach(k => { const h = S.map.h[k]; if (h && h.o && !h.pit && h.lair == null && !h.steel) { h.o = 0; h.col = 1; delete h.tt; } else if (!h) S.map.h[k] = { o: 0, col: 1 }; });
    CE.ev(S, { t: 'collapse', cells }); CE.collapseCheck(S, cells); return;
  }
  const id = ++S.map.tid; S.map.tiles.push({ id, type, cells, owner: owner == null ? -1 : owner });
  const T = TILES[type]; const pitIdx = T.pit ? T.c.findIndex(c => c[0] === T.pit[0] && c[1] === T.pit[1]) : -1;
  cells.forEach((k, i) => { const h = S.map.h[k] = S.map.h[k] || {}; h.o = 1; h.col = 0; h.tt = type; h.tile = id; if (i === pitIdx && pitCell) { h.pit = 1; } });
  CE.ev(S, { t: 'tile', cells, type });
};
/* creatures buried under a collapse (advanced: roll D12, 1 = death) */
CE.collapseCheck = function (S, cells) {
  for (const g of Object.values(S.groups).slice()) {
    if (!g.pos || !cells.includes(g.pos)) continue; const h = S.map.h[g.pos]; if (h && h.o) continue;
    g.trapped = true; g.dig = null;
    if (S.opts.adv) for (const u of CE.creatures(S, g).slice()) { if (CE.def(S, u).kind === 'necro') { if (CE.d(S, 12) === 1) { CE.log(S, '¡El nigromante muere aplastado!'); CE.necroDead(S, g.owner, null); return; } continue; } if (CE.d(S, 12) === 1) { g.cards = g.cards.filter(x => x !== u); CE.log(S, CE.def(S, u).name + ' muere aplastado.'); } }
    if (!CE.creatures(S, g).length && !CE.hasNecro(S, g)) { g.cards.forEach(u => { if (!CE.isCreature(S, u)) CE.floorCard(S, g.pos, u); }); delete S.groups[g.id]; }
  }
};
CE.untrap = (S) => { Object.values(S.groups).forEach(g => { if (g.trapped && g.pos && S.map.h[g.pos] && S.map.h[g.pos].o) g.trapped = false; }); };

/* excavation card handling: returns a pending placement prompt for the active player */
CE.beginDig = function (S, g, mode) {
  const cu = CE.drawX(S); g.dig = { mode, card: cu, rocks: 3, from: g.pos };
  if (g.sledge === S.turnNo && g.sledgeCard != null && g.cards.includes(g.sledgeCard)) { g.cards.splice(g.cards.indexOf(g.sledgeCard), 1); CE.discardConj(S, g.sledgeCard); g.sledgeCard = null; }   // the sledge is spent
  CE.markActed(S, g); CE.log(S, S.players[g.owner].name + ' empieza a ' + (mode === 'excavate' ? 'excavar' : 'derrumbar') + ' (escuadra ' + g.slot + ').');
  CE.ev(S, { t: 'dig', g: g.id });
  if (CE.digSpeed(S, g, false) >= 4) return CE.digProgress(S, g);   // Immediate Excavator; everyone else only places the 3 rocks this turn
  CE.log(S, 'Se colocan 3 rocas sobre la carta de excavación.'); return { done: false };
};
CE.digContinue = function (S, g) {
  if (!g.dig) return false; CE.markActed(S, g); return CE.digProgress(S, g);
};
CE.digProgress = function (S, g) {
  const sp = CE.digSpeed(S, g, true);
  // flank diggers are consumed as well
  if (sp >= 4 && g.dig.rocks === 3 && CE.digSpeed(S, g, false) >= 4) g.dig.rocks = 0; else {
    if (sp > CE.digSpeed(S, g, false)) Object.values(S.groups).filter(o => o.owner === g.owner && o.id !== g.id && CE.isAdj(o.pos, g.pos) && CE.canAct(S, o) && !o.dig && CE.digSpeed(S, o, false) > 0).forEach(o => CE.markActed(S, o));
    g.dig.rocks -= sp;
  }
  if (g.dig.rocks > 0) { CE.log(S, 'Quedan ' + g.dig.rocks + ' rocas por retirar.'); return { done: false }; }
  return CE.digReveal(S, g);
};
CE.digReveal = function (S, g) {
  const P = S.players[g.owner]; const mode = g.dig.mode; const old = g.dig.card; S.disc.x.push(old); S.lastDig = g.id;   // excavators of the latest dig (events that refer to them)
  let cu = old, guard = 0;
  while (CE.DEFS[S.cards[cu].def].kind === 'event' && guard++ < 50) { P.evq.push({ type: 'x', u: cu }); cu = CE.drawX(S); S.disc.x.push(cu); S.disc.x.pop(); S.disc.x.push(cu); }
  if (CE.DEFS[S.cards[old].def].kind !== 'event') { /* first card was a tile */ } else { /* discard stack kept */ }
  const d = CE.DEFS[S.cards[cu].def];
  g.dig.final = cu; S.disc.x.push(cu);
  const lst = CE.placements(S, g, d.tile, mode, {});
  if (!lst.length) { CE.log(S, 'No hay sitio legal para la loseta: la excavación falla y debe empezar de nuevo.'); g.dig = null; return { done: true, failed: true }; }
  S.pend = { t: 'place', who: g.owner, g: g.id, tile: d.tile, mode, opts: lst, card: cu, name: d.name, text: d.text };
  S.pendFrom = S.pendFrom || S.ph; S.ph = 'place';
  return { done: true, place: true };
};
CE.confirmPlacement = function (S, idx) {
  const pd = S.pend; if (!pd || pd.t !== 'place') return false; const g = S.groups[pd.g]; const opt = pd.opts[idx]; if (!opt) return false;
  const d = CE.DEFS[S.cards[pd.card].def]; const mode = pd.mode; const owner = pd.who;
  CE.applyTile(S, pd.tile, opt.cells, mode, owner, true);
  CE.log(S, S.players[owner].name + (mode === 'excavate' ? ' abre ' : ' derrumba ') + (TILES[pd.tile] ? TILES[pd.tile].n : pd.tile) + '.', { shade: opt.cells });
  if (pd.events) { /* event driven placement */ S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; if (pd.cb) pd.cb(opt); return true; }
  g.dig = null; CE.untrap(S);
  if (mode === 'excavate') CE.excavationSpawn(S, g, d, opt.cells);
  S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; g.canStep = opt.cells.filter(k => CE.isAdj(k, g.pos) && S.map.h[k] && S.map.h[k].o);
  return true;
};
CE.furthest = (S, cells, from) => cells.slice().filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit).sort((a, b) => dist(b, from) - dist(a, from))[0] || cells[0];
CE.excavationSpawn = function (S, g, d, cells) {
  const nm = d.name.toLowerCase(); const fur = CE.furthest(S, cells, g.pos); const pitK = cells.find(k => S.map.h[k] && S.map.h[k].pit && S.map.h[k].tile === S.map.tid);
  const gorep = (n) => { g.res[1] += n; }; const o = { toGroup: g.id, cardAt: fur };
  if (d.tile === 'shrine' || d.tile === 'temple') {
    const rolls = /temple/.test(d.tile) ? 3 : 2; const pk_ = cells.find(k => S.map.h[k].pit && S.map.h[k].tile === S.map.tid) || cells[0];
    if (S.protDeck.length) { const pu = S.protDeck.shift(); const pg = CE.newGroup(S, { owner: -1, pos: pk_, cards: [pu], prot: true, wm: true }); CE.log(S, '¡Un Protector (' + CE.def(S, pu).name + ') guarda este lugar!'); }
    for (let i = 0; i < rolls; i++) { const t = CE.d(S, 4); if (t <= 3) { const r = [0, 0, 0]; r[t - 1] = CE.d(S, 4); CE.floorRes(S, pk_, r); } else { const u = CE.drawNonEvent(S, ['b', 'c', 's', 'a'][CE.d(S, 4) - 1]); if (u == null) { CE.log(S, 'El mazo está agotado: no aparece nada.'); continue; } const dk = CE.def(S, u).kind; if (dk === 'creature') { const pgr = CE.groupsAt(S, pk_).find(x => x.prot); if (pgr && CE.fits(S, pgr.cards.concat([u]))) pgr.cards.push(u); else CE.placeWild(S, [u], pk_); } else CE.floorCard(S, pk_, u); } }
    return;
  }
  if (/corpses|bones of the lost/.test(nm)) { gorep(CE.d(S, 4)); return; }
  if (/darkened craft|coldest flame/.test(nm)) { g.res[2] += CE.d(S, 4); return; }
  if (/stones|precious walls/.test(nm)) { g.res[0] += CE.d(S, 4); return; }
  if (/dread|awaken thee dark/.test(nm)) { const u = CE.drawNonEvent(S, ['b', 'c', 's', 'a'][CE.d(S, 4) - 1]); CE.spawnPut(S, null, u, fur, { cardAt: fur }); return; }
  if (d.tile === 'throneroom') { const t = CE.d(S, 4); if (t <= 3) { g.res[t - 1] += CE.d(S, 4); } else { const u = CE.drawNonEvent(S, ['b', 'c', 's', 'a'][CE.d(S, 4) - 1]); const at = (cells.find(k => S.map.h[k].pit && S.map.h[k].tile === S.map.tid)) || fur; CE.spawnPut(S, null, u, at, { cardAt: at }); } return; }
  CE.spawnRoll(S, fur, o);
};

/* ---------- hire & subdue ---------- */
CE.hireCost = (S, w) => CE.creatures(S, w).reduce((a, u) => { const c = CE.def(S, u).cost || [0, 0, 0]; return [a[0] + c[0], a[1] + c[1], a[2] + c[2]]; }, [0, 0, 0]);
CE.poolRes = function (S, g) {
  const res = g.res.slice(); const seen = new Set([g.id]); const q = [g];
  while (q.length) { const x = q.shift(); Object.values(S.groups).filter(o => o.owner === g.owner && !seen.has(o.id) && CE.isAdj(o.pos, x.pos)).forEach(o => { seen.add(o.id); q.push(o); for (let i = 0; i < 3; i++) res[i] += o.res[i]; }); }
  return { res, ids: [...seen] };
};
CE.canHire = function (S, g, w) {
  if (w.prot) return false; const c = CE.hireCost(S, w); const pool = CE.poolRes(S, g).res; if (!CE.freeSlots(S, g.owner).length) return false; return c[0] <= pool[0] && c[1] <= pool[1] && c[2] <= pool[2];
};
CE.payFrom = function (S, g, cost) {
  const need = cost.slice(); const ids = CE.poolRes(S, g).ids; const order = ids.map(id => S.groups[id]).filter(Boolean);   // same BFS pool that canPay uses
  for (const o of order) for (let i = 0; i < 3; i++) { const t = Math.min(need[i], o.res[i]); o.res[i] -= t; need[i] -= t; }
};
// Advanced: hire ONE creature of a multi-creature wandering squad; it lands adjacent to its former squad (or joins the hirer).
CE.splitHire = function (S, g, w, u, dry) {
  if (w.prot || !w.cards.includes(u) || !CE.isCreature(S, u) || CE.creatures(S, w).length < 2 || !CE.freeSlots(S, g.owner).length && !CE.fits(S, g.cards.concat([u]))) return null;
  const c = CE.def(S, u).cost || [0, 0, 0]; const pool = CE.poolRes(S, g).res; if (c[0] > pool[0] || c[1] > pool[1] || c[2] > pool[2]) return null;
  let pos = null; const p = g.owner;
  if (CE.fits(S, g.cards.concat([u]))) pos = g.pos;
  else if (CE.freeSlots(S, p).length) pos = CE.nb(w.pos).find(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length) || null;
  if (!pos) return null; if (dry) return true;
  w.cards.splice(w.cards.indexOf(u), 1);
  const id = CE.newGroup(S, { owner: -1, pos, cards: [u], res: [0, 0, 0] }); const nw = S.groups[id];
  return nw;
};
CE.captureWild = function (S, g, w, mode) {
  const p = g.owner; if (!S.groups[w.id]) return null; const slots = CE.freeSlots(S, p);
  let pos = w.pos; const h = S.map.h[pos];
  if (h && h.pit) { const cand = nb(pos).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).some(x => x.owner !== p || !CE.fits(S, x.cards.concat(w.cards)))); const mine = cand.find(k => CE.groupsAt(S, k).some(x => x.owner === p && CE.fits(S, x.cards.concat(w.cards)))); pos = mine || cand[0] || pos; if (!cand.length) { CE.log(S, 'No hay espacio junto al Foso: las criaturas dominadas mueren.'); CE.killGroup(S, w, p, {}); return null; } }
  const f = S.floor[w.pos]; const into = CE.groupsAt(S, pos).find(x => x.owner === p);
  let ng;
  if (into && CE.fits(S, into.cards.concat(CE.creatures(S, w)))) { ng = into; into.cards = into.cards.concat(w.cards); for (let i = 0; i < 3; i++) into.res[i] += w.res[i]; }
  else if (slots.length) { const gid = CE.newGroup(S, { owner: p, slot: slots[0], pos, cards: w.cards.slice(), res: w.res.slice() }); ng = S.groups[gid]; }
  else { CE.log(S, 'Sin escuadras libres: las criaturas dominadas mueren.'); CE.killGroup(S, w, p, {}); return null; }
  const wasBuried = w.trapped && S.map.h[w.pos] && !S.map.h[w.pos].o && ng.pos === w.pos; delete S.groups[w.id]; if (wasBuried) ng.trapped = true;   // monsters buried by a collapse stay buried when subdued
  if (f) { for (let i = 0; i < 3; i++) ng.res[i] += f.res[i]; f.res = [0, 0, 0]; f.cards.slice().forEach(u => { if (CE.canTake(S, ng, u)) { ng.cards.push(u); f.cards.splice(f.cards.indexOf(u), 1); } }); CE.cleanFloor(S); }
  if (!CE.fits(S, ng.cards)) {   // rules p.19: creatures that do not fit in the new squad's size limit are considered killed by the Subduing Squad
    const lost = [];
    while (!CE.fits(S, ng.cards) && CE.creatures(S, ng).length > 1) { const cr = CE.creatures(S, ng).slice().sort((x, y) => CE.w(S, y) - CE.w(S, x)); const u = cr[0]; ng.cards = ng.cards.filter(x => x !== u); if (S.cards[u]) S.cards[u].gone = 1; lost.push(CE.def(S, u).name); }
    if (lost.length) CE.log(S, 'No caben en la escuadra y mueren: ' + lost.join(', ') + '.', { shade: [ng.pos] });
  }
  if (mode === 'subdue') CE.markActed(S, ng); else CE.creatures(S, ng).forEach(u => { if (!into) S.cards[u].mu = 0; });
  CE.log(S, S.players[p].name + (mode === 'subdue' ? ' somete a ' : ' contrata a ') + ng.cards.filter(u => CE.isCreature(S, u)).map(u => CE.def(S, u).name).join(', ') + '.', { shade: [ng.pos] });
  if (!into) ng.must = true;
  CE.ev(S, { t: 'capture', g: ng.id });
  return ng;
};
})(typeof window !== 'undefined' ? window : globalThis);
