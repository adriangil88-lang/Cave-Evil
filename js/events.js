/* Cave Evil digital – event cards, wandering-monster movement, Awakened Evils, win conditions */
(function (root) {
'use strict';
const CE = root.CE;
const { key, nb, dist } = CE;
const R3 = ['m', 'g', 's'];

/* ---------- movement helpers for event driven walking ---------- */
/* first step of the shortest open-tunnel route from g to target (null when there is none) */
CE.pathNext = function (S, g, target) {
  if (g.pos === target) return null; const seen = new Map([[g.pos, null]]); const q = [g.pos]; let found = false;
  const blocked = (k) => CE.groupsAt(S, k).some(o => o.id !== g.id && (o.owner !== g.owner || !CE.fits(S, o.cards.concat(g.cards))));
  while (q.length && !found) { const c = q.shift(); for (const k of nb(c)) { if (seen.has(k)) continue; const h = S.map.h[k]; if (!h || !h.o) continue; if (k !== target && blocked(k)) continue; seen.set(k, c); if (k === target) { found = true; break; } q.push(k); } }
  if (!found) return null; let k = target; while (seen.get(k) !== g.pos) { k = seen.get(k); if (k == null) return null; } return k === target && blocked(k) ? null : k;
};
CE.stepToward = function (S, g, target, n, opt) {
  if (!S.groups[g.id]) return 0; opt = opt || {}; let steps = 0; const away = !!opt.away;
  while (steps < n) {
    const hostN = CE.adjHostiles(S, g).filter(o => o.owner >= 0 || g.owner >= 0);
    if (steps > 0 && hostN.some(o => o.owner !== g.owner && !(g.owner < 0 && o.owner < 0))) break;
    let best = null, bd = away ? -1 : 1e9;
    if (!away) { const pn = CE.pathNext(S, g, target); if (pn) { best = pn; bd = dist(pn, target); } }   // follow the real tunnel route when one exists
    if (!best) for (const k of nb(g.pos)) {
      const h = S.map.h[k]; if (!h || !h.o) continue; if (CE.groupsAt(S, k).some(o => o.id !== g.id && (o.owner !== g.owner || !CE.fits(S, o.cards.concat(g.cards))))) continue;
      const dd = dist(k, target); if (away ? dd > bd : dd < bd) { bd = dd; best = k; }
    }
    if (best && !away && best === CE.pathNext(S, g, target)) { /* path step: always progress */ } else if (!best || (!away && dist(best, target) >= dist(g.pos, target) && dist(g.pos, target) > 0 && dist(best, target) > dist(g.pos, target) - 0)) { if (!best || dist(best, target) >= dist(g.pos, target)) break; }
    g.pos = best; steps++; if (g.owner >= 0) CE.pickupAt(S, g, best);
    if (CE.hostPit(S, best) && !opt.stopPit) { /* wild monsters may stand on pits only at start */ }
  }
  // wandering monsters cannot stop on a spawn pit unless they started there
  const h = S.map.h[g.pos]; if (h && h.pit && steps > 0 && g.owner >= 0) { const o = nb(g.pos).find(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length); if (o) g.pos = o; }
  // a player squad that ends up on the space of a friendly squad merges with it (size was already checked while stepping)
  const plain = (x) => x.owner >= 0 || (!x.prot && !x.beast && !x.inert);   // wandering squads that meet also join (they never share a space)
  if (steps > 0 && g.pos && plain(g)) { const fr = CE.groupsAt(S, g.pos).find(o => o.id !== g.id && o.owner === g.owner && plain(o) && CE.fits(S, o.cards.concat(g.cards))); if (fr) { if (g.slot === 'N') CE.mergeInto(S, g, fr); else CE.mergeInto(S, fr, g); CE.log(S, 'Las escuadras se fusionan.', { shade: [g.pos] }); } }
  return steps;
};
CE.hostPit = (S, k) => !!(S.map.h[k] && S.map.h[k].pit);
/* Wandering monsters march toward a target: the CURRENT player chooses their paths, but each step must belong to a most-direct route (rulebook p.31).
   CE.wildEnds returns every space the monster can end on following such routes (distance-map steps that each get 1 closer). */
CE.distMap = function (S, target) { const m = new Map([[target, 0]]); const q = [target]; while (q.length) { const c = q.shift(); for (const k of nb(c)) { if (m.has(k)) continue; const h = S.map.h[k]; if (!h || !h.o) continue; m.set(k, m.get(c) + 1); q.push(k); } } return m; };
CE.wildEnds = function (S, g, target, n, join) {
  const dm = CE.distMap(S, target); if (!dm.has(g.pos)) return null;
  const blocked = (k) => CE.groupsAt(S, k).some(o => o.id !== g.id && !(join && o.owner < 0 && !o.prot && CE.fits(S, g.cards.concat(o.cards)) && k === target));
  const ends = new Set(); const seen = new Set();
  const go = (pos, left, first) => {
    const key_ = pos + '|' + left; if (seen.has(key_)) return; seen.add(key_);
    const hostile = !first && CE.adjHostiles(S, g, pos).some(o => o.owner >= 0);
    if (left === 0 || hostile || pos === target) { ends.add(pos); return; }
    let any = false;
    for (const k of nb(pos)) { if (!dm.has(k) || dm.get(k) !== dm.get(pos) - 1 || blocked(k)) continue; any = true; go(k, left - 1, false); }
    if (!any) ends.add(pos);
  };
  go(g.pos, n, true); return [...ends];
};
/* shortest route through open tunnels (falls back to a straight line when the two points are not connected) */
CE.tunnelPath = function (S, from, to) { const dm = CE.distMap(S, to); if (!dm.has(from)) return CE.line(from, to); const out = [from]; let c = from; while (c !== to) { const n = nb(c).find(k => dm.has(k) && dm.get(k) === dm.get(c) - 1); if (!n) break; out.push(n); c = n; } return out; };
CE.wildQueue = function (S, target) { return Object.values(S.groups).filter(g => g.owner < 0 && !g.prot && g.pos && !g.frozen && !g.trapped).map(g => g.id); };
CE.wildRate = (S, g) => { const rs = CE.creatures(S, g).map(u => CE.moveRate(S, u)); return Math.min(...rs, 9) || Math.max(...rs, 0); };
CE.wildRun = function (S) {
  const w = S.wm; const p = S.turn;
  while (w.i < w.ids.length) {
    const g = S.groups[w.ids[w.i]]; if (!g || !g.pos) { w.i++; continue; }
    let tgt = w.target; if (w.mode === 'near') { const others = Object.values(S.groups).filter(o => o.owner < 0 && !o.prot && o.id !== g.id && o.pos).sort((a, b) => dist(a.pos, g.pos) - dist(b.pos, g.pos) || a.id - b.id); if (!others.length) { w.i++; continue; } tgt = others[0].pos; if (dist(tgt, g.pos) <= 1 && CE.fits(S, g.cards.concat(others[0].cards))) { /* already adjacent: joins by stepping in */ } }
    const n = CE.wildRate(S, g); const ends = CE.wildEnds(S, g, tgt, n, w.mode === 'near');
    if (!ends) { if (w.mode !== 'near') CE.stepToward(S, g, tgt, n); w.i++; continue; }
    if (ends.length > 1 && !S.players[p].ai && w.ch[g.id] == null) { S.pend = { t: 'wpath', who: p, gid: g.id, cands: ends, target: tgt }; S.pendFrom = S.pendFrom || S.ph; S.ph = 'wpath'; return false; }
    const pick = w.ch[g.id] != null ? w.ch[g.id] : (S.players[p].ai && CE.AI && ends.length > 1 ? CE.AI.opt(S, p, ends.map(e => ({ v: e, f: { cPath: -CE.dist(e, tgt) / 6 } }))) : ends.slice().sort((a, b) => CE.dist(a, tgt) - CE.dist(b, tgt) || (a < b ? -1 : 1))[0]);
    if (pick !== g.pos) { g.pos = pick; CE.log(S, 'Un monstruo errante avanza.', { shade: [pick] }); }
    if (w.mode === 'near') { const mate = CE.groupsAt(S, g.pos).find(o => o.owner < 0 && o.id !== g.id && !o.prot && CE.fits(S, g.cards.concat(o.cards))); if (mate) { g.cards = g.cards.concat(mate.cards); delete S.groups[mate.id]; CE.log(S, 'Dos monstruos errantes se unen.', { shade: [g.pos] }); } }
    w.i++;
  }
  S.wm = null; return true;
};
CE.wildToward = function (S, target) { S.wm = { target, ids: CE.wildQueue(S, target), i: 0, ch: {} }; CE.wildRun(S); };
CE.moveAwayGroupsOf = function (S, g, n) {};

/* ---------- placement helpers for tile events ---------- */
CE.eventPlacements = function (S, type, origin, n, any) {
  const T = CE.TILES[type]; const out = []; const seen = new Set();
  const dd = (k) => Math.abs(dist(k, origin) - n);
  const anchors = []; for (const k of CE.disc(origin, n + 2)) { const h = S.map.h[k]; if (h && (h.o || h.steel || h.lair != null)) continue; if (!nb(k).some(x => S.map.h[x] && S.map.h[x].o)) continue; anchors.push(k); }
  anchors.sort((a, b) => dd(a) - dd(b) || (a < b ? -1 : 1));
  for (const an of anchors.slice(0, any ? 400 : 50)) for (let rot = 0; rot < 6; rot++) for (const mir of (T.chiral ? [false, true] : [false])) for (let ci = 0; ci < T.c.length; ci++) {
    const cells = CE.placeShape(type, an, rot, mir, ci); let ok = true;
    for (const k of cells) { const h = S.map.h[k]; if (h && (h.steel || h.lair != null || h.pit || h.crystal != null)) { ok = false; break; } }
    if (!ok) continue; const sig = cells.slice().sort().join('|'); if (seen.has(sig)) continue; seen.add(sig);
    if (T.pit) { const pi = T.c.findIndex(c => c[0] === T.pit[0] && c[1] === T.pit[1]); if (pi >= 0 && CE.groupsAt(S, cells[pi]).some(x => x.owner >= 0)) continue; }
    out.push({ cells, rot, mir, ci, an, d: dd(an) });
  }
  out.sort((a, b) => a.d - b.d); return out.slice(0, any ? 600 : 120);
};
CE.eventTile = function (S, p, origin, n, after) {
  const cu = CE.drawTile(S); if (cu == null) return false;
  const d = CE.DEFS[S.cards[cu].def]; const any = !!(after && after.k === 'two'); const opts = CE.eventPlacements(S, d.tile, origin, n, any);   // "any legal place" (Revealed Chambers) = anywhere next to explored cave
  if (!opts.length) { CE.log(S, 'No hay sitio legal para la loseta del evento.'); return false; }
  CE.log(S, 'Evento: loseta ' + CE.TILES[d.tile].n + ' a ' + n + ' casillas.');
  S.pend = { t: 'place', who: p, events: true, tile: d.tile, mode: 'excavate', opts, card: cu, name: d.name, text: d.text, after: after || null };
  S.pendFrom = S.pendFrom || S.ph; S.ph = 'place'; return true;
};
// Excavation / collapse spells: draw a tile (events ignored) and let the caster choose where it goes.
CE.spellTile = function (S, p, g, mode, centers, filt) {
  const cu = CE.drawTile(S); if (cu == null) return false; const d = CE.DEFS[S.cards[cu].def]; const seen = new Set(); let opts = [];
  for (const c of centers.slice(0, 80)) CE.placements(S, { pos: c, owner: p, id: -1 }, d.tile, mode).forEach(o => { const sig = o.cells.slice().sort().join('|'); if (seen.has(sig) || (mode === 'collapse' && o.cells.includes(g.pos)) || (filt && !filt(o))) return; seen.add(sig); opts.push(o); });
  if (!opts.length) { CE.log(S, 'No hay sitio legal para la loseta del hechizo.'); S.disc.x.push(cu); return false; }
  opts.sort((a, b) => dist(a.cells[0], g.pos) - dist(b.cells[0], g.pos)); opts = opts.slice(0, 120);
  S.pend = { t: 'place', who: p, events: true, tile: d.tile, mode, opts, card: cu, name: d.name, text: d.text, after: null };
  S.pendFrom = S.pendFrom || S.ph; S.ph = 'place'; return true;
};
CE.afterPlace = function (S, pd, opt) {
  const a = pd.after; if (!a) return;
  if (a.k === 'card') { const fur = CE.furthest(S, opt.cells, S.map.pit); const u = CE.drawNonEvent(S, ['b', 'c', 's', 'a'][CE.d(S, 4) - 1]); CE.spawnPut(S, null, u, fur, { cardAt: fur }); }
  if (a.k === 'two' && a.n > 0) { CE.eventTile(S, pd.who, S.map.pit, 6, { k: 'two', n: a.n - 1 }); }
};

/* ---------- the events ---------- */
const spawnCard = (S, deck, pos) => { const u = CE.drawNonEvent(S, deck); CE.spawnPut(S, null, u, pos, {}); };
const randDeck = (S) => ['b', 'c', 's', 'a'][CE.d(S, 4) - 1];
const nearThrone = (S, p) => CE.nearestPit(S, CE.necroPos(S, p), 'throne');
const lairEntry = (S, p) => S.lair[p].hallEnd;
const resRoll = (S) => { let t; do { t = CE.d(S, 4); } while (t === 4); return t; };
const placeRes = (S, pos, t, n) => { const r = [0, 0, 0]; r[t - 1] = n; CE.floorRes(S, pos, r); };
const allPits = (S) => { const base = [S.map.pit].concat(S.throne); const extra = Object.keys(S.map.h).filter(k => S.map.h[k] && S.map.h[k].pit && S.map.h[k].o && !base.includes(k)); return base.concat(extra); };   // includes Spawn Pits found in excavated Shrines / Temples / Thronerooms
/* "D12 spaces from ..." (rulebook p.23): the spaces are counted by the player, so a HUMAN player picks the exact space among those at that distance; the AI gets a random one */
CE.resumeSpot = function (S, c, k, p) {
  if (c.k === 'tile') { CE.eventTile(S, p, k, c.n); return; }
  if (c.k === 'card') CE.spawnCardFromDeck(S, c.deck, k, true);
  else if (c.k === 'res') placeRes(S, k, c.t, c.n);
  else if (c.k === 'blood') CE.floorRes(S, k, [0, c.n, 0]);
  else if (c.k === 'pile') CE.placeWild(S, c.cards, k);
};
CE.eventSpot = function (S, p, origin, n, cont) {
  const c = CE.hexCands(S, origin, n);
  if (c.length > 1 && !S.players[p].ai) { S.pend = { t: 'espot', who: p, cands: c, cont, name: cont.name || '' }; S.pendFrom = S.pendFrom || S.ph; S.ph = 'espot'; return; }
  let spot; if (c.length > 1 && S.players[p].ai && CE.AI) { const myK = S.lair && S.lair[p] ? S.lair[p].crystal : origin; const foeKs = (S.lair || []).filter((L, i) => i !== p && S.players[i].alive).map(L => L.crystal);
    spot = CE.AI.opt(S, p, c.map(k => ({ v: k, f: { cSpot: -CE.dist(k, myK) / 8, cSpotF: foeKs.length ? -Math.min.apply(null, foeKs.map(f => CE.dist(k, f))) / 8 : 0 } }))); }
  else spot = c.length ? c[CE.rnd(S, c.length) - 1] : origin;
  CE.resumeSpot(S, cont, spot, p);
};
/* Demonic Wind: each Necromancer chooses which creature he gives to the player on his right (humans choose, the AI gives its cheapest) */
CE.windCands = (S, q) => CE.playerGroups(S, q).flatMap(g => CE.creatures(S, g).filter(u => CE.def(S, u).kind !== 'necro'));
CE.windRun = function (S) {
  const w = S.wind, pl = CE.liveNecros(S);
  for (; w.i < pl.length; w.i++) { const q = pl[w.i]; const c = CE.windCands(S, q); if (c.length > 1 && S.players[q].ai && w.ch[q] == null && CE.AI) w.ch[q] = CE.AI.opt(S, q, c.map(u => ({ v: u, f: { cWind: -((CE.def(S, u).cost || [0, 0, 0]).reduce((a, b) => a + b, 0)) / 5 } }))); if (c.length > 1 && !S.players[q].ai && w.ch[q] == null) { S.pend = { t: 'wind', who: q, cands: c }; S.pendFrom = S.pendFrom || S.ph; S.ph = 'wind'; return false; } }
  CE.EVENTS['demonic wind:apply'](S); S.wind = null; return true;
};
/* Thaumaturgic Knowledge: draw 2 discards - a HUMAN chooses which discard pile each one comes from */
CE.tkRun = function (S, p) {
  const t = S.tk; while (t.left > 0) {
    const ks = ['b', 'c', 's', 'a'].filter(k => S.disc[k].length); if (!ks.length) break;
    if (ks.length > 1 && !S.players[p].ai) { S.pend = { t: 'tk', who: p, decks: ks, left: t.left }; S.pendFrom = S.pendFrom || S.ph; S.ph = 'tk'; return false; }
    const k = ks.length > 1 && CE.AI ? CE.AI.opt(S, p, ks.map(x => { const top = S.disc[x][S.disc[x].length - 1]; const f = { cDeck: top != null ? ((CE.def(S, top).cost || [0, 0, 0]).reduce((a, b) => a + b, 0)) / 6 : 0 }; f['dk' + x.toUpperCase()] = 1; return { v: x, f }; })) : ks[ks.length > 1 ? CE.d(S, ks.length) - 1 : 0]; S.players[p].hand.push(S.disc[k].pop()); t.left--;
  }
  S.tk = null; return true;
};
CE.EVENTS = {
  'incur wrath': (S, p) => { const dk = randDeck(S); CE.eventSpot(S, p, lairEntry(S, p), CE.d(S, 12), { k: 'card', deck: dk, name: 'Incur Wrath' }); },
  'assault on lair': (S, p) => { const dk = randDeck(S); CE.eventSpot(S, p, lairEntry(S, p), CE.d(S, 12), { k: 'card', deck: dk, name: 'Assault on Lair' }); },
  'slave revolt': (S) => { Object.values(S.groups).filter(g => g.owner >= 0).forEach(g => { const rev = CE.creatures(S, g).filter(u => CE.def(S, u).deck === 'b' && CE.def(S, u).kind === 'creature'); rev.forEach(u => { if (CE.def(S, u).kind === 'necro') return; g.cards = g.cards.filter(x => x !== u); const ng = CE.newGroup(S, { owner: -1, pos: g.pos, cards: [u], wm: true }); const w = S.groups[ng]; CE.stepToward(S, w, S.map.pit, 0); CE.stepToward(S, w, CE.necroPos(S, g.owner), CE.moveRate(S, u), { away: true }); CE.unstack(S, w); }); if (!g.cards.length) delete S.groups[g.id]; }); CE.log(S, 'Las criaturas de Soborno se rebelan.'); },
  'abyssic greed': (S) => { for (let i = 0; i < 2; i++) CE.spawnRoll(S, S.map.pit, {}); },
  'blessing from beneath': (S, p) => { const t = resRoll(S), n = CE.d(S, 4); CE.eventSpot(S, p, S.map.pit, CE.d(S, 12), { k: 'res', t, n, name: 'Blessing from Beneath' }); },
  'cavernous coincidence': (S, p) => CE.eventTile(S, p, S.map.pit, CE.d(S, 12)),
  'corridor of decrepitude': (S, p) => CE.eventTile(S, p, lairEntry(S, p), CE.d(S, 12)),
  'meaningless mazedoor': (S, p) => CE.eventTile(S, p, lairEntry(S, p), CE.d(S, 12)),
  'ancient undwelling': (S, p) => CE.eventTile(S, p, CE.necroPos(S, p), CE.d(S, 4)),
  'passage of the insane': (S, p) => CE.eventTile(S, p, lairEntry(S, p), CE.d(S, 12), { k: 'card' }),
  'demonic wind': (S) => { S.wind = { i: 0, ch: {} }; CE.windRun(S); },
  'demonic wind:apply': (S) => { const pl = CE.liveNecros(S); const give = pl.map(p => { const cs = CE.playerGroups(S, p).flatMap(g => CE.creatures(S, g).filter(u => CE.def(S, u).kind !== 'necro').map(u => ({ g, u }))); cs.sort((a, b) => cost(S, a.u) - cost(S, b.u)); const ch = S.wind && S.wind.ch[p]; return ch != null ? (cs.find(x => x.u === ch) || cs[0]) : cs[0]; }); give.forEach((x, i) => { if (!x) return; const to = pl[(i + 1) % pl.length]; const slots = CE.freeSlots(S, to); const g = x.g; if (!slots.length) return; g.cards = g.cards.filter(c => c !== x.u); const ng = CE.newGroup(S, { owner: to, slot: slots[0], pos: g.pos, cards: [x.u] }); CE.creatures(S, S.groups[ng]).forEach(u => S.cards[u].mu = 99); if (!g.cards.length) delete S.groups[g.id]; CE.stepToward(S, S.groups[ng], CE.necroPos(S, to), CE.moveRate(S, x.u));
    { const ngg = S.groups[ng]; if (ngg && CE.groupsAt(S, ngg.pos).some(o => o.id !== ngg.id && o.owner !== ngg.owner && !o.inert && !o.beast)) {   // never share a space with the former owner's squad: step aside, or stay with the old owner if there is no room
      const tp = CE.necroPos(S, to); const free = nb(ngg.pos).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length).sort((p1, p2) => dist(p1, tp) - dist(p2, tp));
      if (free.length) ngg.pos = free[0]; else { const og = S.groups[g.id] || null; if (og) { og.cards.push(x.u); delete S.groups[ng]; return; } ngg.pos = nb(ngg.pos).find(k => S.map.h[k] && S.map.h[k].o) || ngg.pos; } } }
    CE.log(S, 'Viento demoníaco: ' + CE.def(S, x.u).name + ' cambia de dueño.'); }); },
  'gorenado': (S, p) => { const path = CE.tunnelPath(S, S.map.pit, CE.necroPos(S, p)); let tot = 0; path.forEach(k => { const f = S.floor[k]; if (f) { tot += f.res[1]; f.res[1] = 0; } CE.groupsAt(S, k).forEach(g => { tot += g.res[1]; g.res[1] = 0; }); }); CE.log(S, 'El Gorenado arrasa el pasillo y se lleva ' + tot + ' Gore.'); CE.ev(S, { t: 'path', cells: path }); },
  'horde of gore': (S, p) => { const pits = S.throne.slice().sort((a, b) => dist(b, CE.necroPos(S, p)) - dist(a, CE.necroPos(S, p))); CE.floorRes(S, pits[0], [0, CE.d(S, 4) + CE.d(S, 4), 0]); },
  'horrifying howls': (S) => { const lv = CE.liveNecros(S); const dd = (q) => dist(CE.necroPos(S, q), S.map.pit); const m = Math.min(...lv.map(dd)); const near = lv.filter(q => dd(q) === m);   // every Necromancer tied for nearest rolls
    near.forEach(q => { const r = CE.d(S, 4); CE.log(S, 'Aullidos: ' + S.players[q].name + ' (más cerca del Foso) saca ' + r + '.'); if (r >= 2) Object.values(S.groups).filter(g => g.owner >= 0 && g.pos && g.pos !== CE.necroPos(S, q)).forEach(g => { if (S.groups[g.id]) CE.stepToward(S, g, CE.necroPos(S, q), Math.max(1, CE.fullRate(S, g))); }); }); },
  'masters call': (S) => CE.wildToward(S, S.map.pit),
  'offering of the dark one': (S) => { const n = CE.d(S, 4); allPits(S).forEach(k => CE.floorRes(S, k, [n, 0, 0])); },
  'replenish the unholy one': (S) => { allPits(S).forEach(k => spawnCard(S, 'b', k)); },
  'sarcophagus annex': (S) => { nb(S.map.pit).forEach(k => CE.floorRes(S, k, [0, 1, 0])); },
  'secret passage of shadows': (S) => { const th = S.throne; const snap = th.map(k => ({ f: S.floor[k] ? JSON.parse(JSON.stringify(S.floor[k])) : null, g: CE.groupsAt(S, k).filter(g => g.owner < 0 && !g.prot).map(g => g.id) })); th.forEach(k => { delete S.floor[k]; }); snap.forEach((s, i) => { const to = th[(i + 3) % 4]; if (s.f) { S.floor[to] = s.f; } s.g.forEach(id => { if (S.groups[id]) S.groups[id].pos = to; }); }); },
  'shadow & dust': (S) => { allPits(S).forEach(k => { delete S.floor[k]; CE.groupsAt(S, k).filter(g => g.owner < 0 && !g.prot).forEach(g => delete S.groups[g.id]); }); },
  'spawn of the serpents seat': (S, p) => CE.spawnRoll(S, nearThrone(S, p), {}),
  'spawnslaught': (S) => allPits(S).forEach(k => CE.spawnRoll(S, k, {})),
  'circumstance of the weakened': (S, p) => { const u = CE.drawNonEvent(S, 's'); if (u != null) S.players[p].hand.push(u); const g = CE.playerGroups(S, p).find(g => g.slot === 'N'); if (g) g.res[0] += 2; },
  'greed': (S, p) => { for (let i = 0; i < 2; i++) CE.spawnRoll(S, nearThrone(S, p), {}); },
  'summoning of the scattered': (S) => CE.wildToward(S, S.throne[0]),
  'blood bile spawn': (S, p) => CE.floorRes(S, nearThrone(S, p), [0, CE.d(S, 4), 0]),
  'blood spawn': (S, p) => { const n = CE.d(S, 4); CE.eventSpot(S, p, lairEntry(S, p), CE.d(S, 12), { k: 'blood', n, name: 'Blood Spawn' }); },
  'bone puke': (S) => CE.floorRes(S, S.map.pit, [0, CE.d(S, 12), 0]),
  'geyser spawn': (S) => { const t = resRoll(S), n = CE.d(S, 12), k = S.throne[CE.d(S, 4) - 1]; placeRes(S, k, t, n); },
  'invading gore scavengers': (S, p) => CE.eventSpot(S, p, lairEntry(S, p), CE.d(S, 4), { k: 'card', deck: 'c', name: 'Invading Gore Scavengers' }),
  'meat spawn': (S, p) => CE.floorRes(S, nearThrone(S, p), [0, CE.d(S, 4), 0]),
  'moving in the black': (S) => CE.wildToward(S, S.throne[1]),
  'screaming spawn': (S, p) => spawnCard(S, randDeck(S), nearThrone(S, p)),
  'unholy blessing': (S) => S.throne.forEach(k => CE.spawnRoll(S, k, {})),
  'obscene romance': (S) => { S.wm = { mode: 'near', target: null, ids: CE.wildQueue(S), i: 0, ch: {} }; CE.wildRun(S); },
  'cesspit spillover': (S, p) => CE.spawnRoll(S, nearThrone(S, p), {}),
  "master's spawn": (S) => { const cs = ['b', 'c', 's', 'a'].map(k => CE.drawNonEvent(S, k)); const crs = cs.filter(u => CE.isCreature(S, u)); const keep = [], extra = []; crs.forEach(u => { if (CE.fits(S, keep.concat([u]))) keep.push(u); else extra.push(u); }); cs.filter(u => !CE.isCreature(S, u)).forEach(u => CE.floorCard(S, S.map.pit, u)); if (keep.length) CE.placeWild(S, keep, S.map.pit); extra.forEach(u => CE.placeWild(S, [u], S.map.pit)); },   // creatures that cannot be grouped legally appear as further wandering squads beside the Pit
  'spawn': (S, p) => { allPits(S).sort((a, b) => dist(a, CE.necroPos(S, p)) - dist(b, CE.necroPos(S, p))).slice(0, 2).forEach(k => CE.spawnRoll(S, k, {})); },
  'spawn of death': (S, p) => { const dk = randDeck(S); const n12 = CE.d(S, 12); const pile = []; let guard = 0, u; do { u = CE.drawConj(S, dk, true); if (u == null) break; if (CE.def(S, u).kind === 'event') CE.boxed(S, u); else pile.push(u); } while ((u == null || !CE.isCreature(S, u)) && guard++ < 200); const cr = pile.filter(x => CE.isCreature(S, x)), rest = pile.filter(x => !CE.isCreature(S, x)); CE.eventSpot(S, p, lairEntry(S, p), n12, { k: 'pile', cards: cr.concat(rest), name: 'Spawn of Death' }); },
  'summoning spawn': (S, p) => spawnCard(S, 's', nearThrone(S, p)),
  'throne spawn': (S, p) => spawnCard(S, randDeck(S), CE.nearestPit(S, lairEntry(S, p), 'throne')),
  'invading force': (S) => CE.wildToward(S, S.throne[2]),
  'regurgitation of resources': (S) => allPits(S).forEach(k => placeRes(S, k, resRoll(S), CE.d(S, 12))),
  // excavation-deck events
  'clanking of the pick': (S) => CE.wildToward(S, S.throne[0]),
  'crumbling walls spawn': (S, p) => { const g = S.lastDig && S.groups[S.lastDig]; const th = g ? S.throne.slice().sort((a, b) => dist(a, g.pos) - dist(b, g.pos))[0] : nearThrone(S, p); CE.spawnRoll(S, th, {}); },
  'digging awakens the beast': (S) => allPits(S).forEach(k => spawnCard(S, randDeck(S), k)),
  'dungeon of the despot': (S, p) => {   // "D4 spaces from Throneroom pit of your choice": the player picks the pit (human: prompt; AI: the one nearest an enemy Necromancer)
    const n = CE.d(S, 4); const foes = CE.liveNecros(S).filter(q => q !== p); const aiPit = S.throne.slice().sort((a, b) => Math.min(...foes.map(q => dist(a, CE.necroPos(S, q))), 99) - Math.min(...foes.map(q => dist(b, CE.necroPos(S, q))), 99))[0];
    if (!S.players[p].ai) { S.pend = { t: 'espot', who: p, cands: S.throne.slice(), cont: { k: 'tile', n, name: 'Dungeon of the Despot: elige la Sala del Trono' }, name: 'Dungeon of the Despot: elige la Sala del Trono' }; S.pendFrom = S.pendFrom || S.ph; S.ph = 'espot'; return; }
    CE.eventTile(S, p, aiPit, n); },
  'revealed chambers of the demoncranker': (S, p) => CE.eventTile(S, p, S.map.pit, 6, { k: 'two', n: 1 }),
  'stench of the disgusting beast': (S, p) => { const g = (S.lastDig && S.groups[S.lastDig]) || CE.playerGroups(S, p)[0]; let u = null, guard = 0; do { u = CE.drawNonEvent(S, 'b'); if (u != null && !CE.isCreature(S, u)) { CE.discardConj(S, u); u = null; } } while (u == null && guard++ < 60); if (g && u != null) { const at = CE.hexAtDist(S, g.pos, 2); CE.spawnPut(S, null, u, at, {}); CE.stepToward(S, g, at || g.pos, CE.fullRate(S, g), { away: true }); } else if (u != null) CE.discardConj(S, u); },
  'thaumaturgic knowledge': (S, p) => { S.tk = { left: 2 }; CE.tkRun(S, p); },
};
function lairDist(S, p, n) { return CE.hexAtDist(S, lairEntry(S, p), n); }
const cost = (S, u) => { const c = CE.def(S, u).cost || [0, 0, 0]; return c[0] + c[1] + c[2]; };
CE.runEvent = function (S, p, ev) {
  const d = CE.DEFS[S.cards[ev.u].def]; const n = d.name.toLowerCase().replace(/’/g, "'");
  const f = CE.EVENTS[n]; CE.log(S, 'Evento: ' + d.name + '.'); CE.ev(S, { t: 'event', name: d.name, u: ev.u });
  if (f) { try { f(S, p); } catch (e) { CE.log(S, 'Evento sin resolver (' + d.name + ').'); } } else CE.log(S, 'Efecto de «' + d.name + '» no automatizado.');
  if (ev.type === 'c') CE.boxed(S, ev.u);
};
CE.runEvents = function (S) {
  const p = S.turn; const P = S.players[p];
  while (P.evq.length) { const ev = P.evq.shift(); CE.runEvent(S, p, ev); if (S.pend) return false; if (S.over) return true; }
  return true;
};

/* ---------- Blood Eye / Awakening ---------- */
CE.eyeAdvance = function (S, n) { S.eye += n; CE.ev(S, { t: 'eye', eye: S.eye }); };
CE.reveals = (S) => S.track.reveal + (S.track.revealed2 ? S.track.lap : 0);
CE.awName = (S) => ({ pit: 'Foso de la Sombra Infinita', bitch: 'La Maldita Diosa del Mal', statue: 'Estatua Oscura de la Muerte', emperor: 'Emperador del Mal Eterno', goat: 'Viejo Cabrón Negro' })[S.aw.k];
CE.AWSTATS = { bitch: 27, statue: 48, emperor: 66, goat: 6 };
CE.checkTrack = function (S, atTurnEnd) {
  const T = S.track;
  { const live = S.players.filter(x => x.alive).length; if (S.aw.st === 'hidden') T.reveal = live >= 4 ? 14 : 12; if (S.aw.st !== 'awake') T.awaken = live >= 4 ? 26 : 23; }   // the icons adjust to the number of necromancers still alive
  if (S.aw.st === 'hidden' && S.eye >= T.reveal && (atTurnEnd || true) && atTurnEnd) { S.aw.st = 'revealed'; CE.log(S, 'El Mal del Despertar se revela: ' + CE.awName(S) + '.'); CE.ev(S, { t: 'reveal', k: S.aw.k }); CE.onReveal(S); }
  if (S.aw.st === 'revealed' && S.eye >= T.awaken) { S.aw.st = 'awake'; CE.log(S, '¡' + CE.awName(S) + ' despierta!'); CE.ev(S, { t: 'awake', k: S.aw.k }); CE.onAwake(S); }
  if (S.eye >= T.reveal + T.lap && !S.over && S.aw.k !== 'emperor' && S.aw.k !== 'bitch') { S.over = { winner: null, why: 'doom' }; CE.log(S, 'El Ojo de Sangre ha completado su vuelta: todos los nigromantes son destruidos.'); }
  if (S.eye >= T.reveal + T.lap && !S.over && (S.aw.k === 'emperor' || S.aw.k === 'bitch')) { /* these keep going until someone wins */ }
};

/* ---------- beasts as groups ---------- */
CE.regBeasts = function () {
  const B = { bitch: ['Darkest Evil Bitch', 'c/m14', 27], statue: ['Darkest Statue of Death', 'c/m16', 48], emperor: ['Eternal Evil Emperor', 'c/m17', 66], goat: ['Evil Black Old Goat', 'ui/aw_goatcard', 6] };
  for (const k in B) { const id = 'beast_' + k; if (CE.DEFS[id]) continue; const v = B[k][2]; const d = { id, name: B[k][0], kind: 'creature', size: 'L', a: [v, v, v, v, v, v], move: 3, carry: 0, exc: 0, cost: [0, 0, 0], text: '', species: ['Beast'], beast: k, img: B[k][1] }; d.fx = CE.parseFx(d); CE.DEFS[id] = d; }
};
CE.spawnBeast = function (S, k, pos, inert) {
  CE.regBeasts(); const u = CE.mk(S, 'beast_' + k);
  const gid = CE.newGroup(S, { owner: -1, pos, cards: [u], prot: true, beast: k, inert: !!inert, wm: true });
  S.aw.g = gid; CE.ev(S, { t: 'beast', k, pos }); return S.groups[gid];
};
const clearPit = (S) => { const pit = S.map.pit; CE.groupsAt(S, pit).forEach(g => { const c = nb(pit).filter(x => S.map.h[x] && S.map.h[x].o && !CE.groupsAt(S, x).length); const mine = c.find(x => true); if (mine) g.pos = mine; }); };
CE.onReveal = function (S) {
  if (S.aw.k === 'goat') { clearPit(S); CE.spawnBeast(S, 'goat', S.map.pit, true); }
  if (S.aw.k === 'statue') { clearPit(S); CE.spawnBeast(S, 'statue', S.map.pit, true); }
};
CE.onAwake = function (S) {
  const k = S.aw.k;
  if (k === 'pit') { S.aw.pitOpen = true; S.aw.go = false; }
  if (k === 'emperor') { clearPit(S); const g = CE.spawnBeast(S, 'emperor', S.map.pit, false); S.aw.focus = null; }   /* the focus is declared at the start of each Cycle (rulebook p.32-33) */
  if (k === 'statue' && S.groups[S.aw.g]) S.groups[S.aw.g].inert = false;
  if (k === 'goat' && S.groups[S.aw.g]) S.groups[S.aw.g].inert = false;
};
CE.beastDead = function (S, g, killerP) {
  const k = g.beast; CE.log(S, '¡' + CE.DEFS['beast_' + k].name + ' ha sido destruido!');
  if (k === 'statue') { S.aw.dead = true; S.aw.eyes = { pos: g.pos }; CE.log(S, 'Los Ojos Brillantes quedan en el Foso: llévalos a tu Cristal Ctónico.'); }
  if ((k === 'emperor' || k === 'goat') && killerP != null && killerP >= 0 && !S.over) { S.over = { winner: killerP, why: k }; }
};
/* "Once per Game" powers are laughed at by the Awakened Evils: no win on the turn one was used (rulebook p.29) */
CE.onceThisTurn = (S, p) => Object.values(S.cards).some(c => c.usedAt === S.turnNo && c.usedBy === p);
CE.eyesCheck = function (S) {
  const e = S.aw && S.aw.eyes; if (!e || S.over) return;
  if (e.g != null) {
    const g = S.groups[e.g]; if (!g) { S.aw.eyes = { pos: e.last || S.map.pit }; return; }
    if (g.owner < 0) { S.aw.eyes = { pos: g.pos }; return; }
    e.last = g.pos;
    if (g.pos === S.lair[g.owner].crystal && !CE.onceThisTurn(S, g.owner)) { S.over = { winner: g.owner, why: 'eyes' }; CE.log(S, S.players[g.owner].name + ' devuelve los Ojos a su Cristal y gana.'); }
  }
};
CE.setEmperorFocus = function (S, ask) {
  const live = CE.liveNecros(S); if (!live.length) return;
  const sc = (p) => S.players[p].ke; const mx = Math.max(...live.map(sc));
  const focusOK = S.aw.focus != null && S.players[S.aw.focus].alive;
  if (mx <= 0) { // nobody has Enemy Kill Points: a Lair is picked at random
    if (focusOK) return; const ord = CE.seats(S).filter(x => live.includes(x)); let r4, g4 = 0; do { r4 = CE.d(S, 4); } while (r4 > ord.length && g4++ < 200); S.aw.focus = ord[Math.min(r4, ord.length) - 1];   // rulebook: roll D4 for the Lair (clockwise from the first player); with fewer Lairs keep rolling until a Lair comes up CE.log(S, 'El Emperador se fija en ' + S.players[S.aw.focus].name + ' (sin puntos de muerte: se sortea una guarida).'); return;
  }
  let c = live.filter(p => sc(p) === mx);
  if (c.length > 1) { if (focusOK && S.aw.leader != null && c.includes(S.aw.leader)) return; const r = c.map(p => [p, CE.d(S, 12)]).sort((x, y) => y[1] - x[1]); c = [r[0][0]]; }
  const decl = c[0];
  if (focusOK && S.aw.leader === decl) return;   // focus only changes when a new player takes the lead
  if (ask && !S.players[decl].ai) { S.aw.leader = decl; return { ask: decl, live }; }   // a HUMAN leader declares the Necromancer himself (he may even choose himself)
  S.aw.leader = decl; const others = live.filter(p => p !== decl); S.aw.focus = others.length ? others.slice().sort((x, y) => sc(y) - sc(x))[0] : decl;   // the leader sends the Emperor against a rival
  CE.log(S, S.players[decl].name + ' (más puntos de muerte) dirige al Emperador contra ' + S.players[S.aw.focus].name + '.');
};
CE.liveNecros = (S) => S.players.map((_, i) => i).filter(p => S.players[p].alive);
CE.checkWin = function (S) {
  if (S.over) return; const l = CE.liveNecros(S);
  if (l.length === 1) { S.over = { winner: l[0], why: 'last' }; CE.log(S, S.players[l[0]].name + ' es el último nigromante en pie.'); }
  else if (!l.length) { S.over = { winner: null, why: 'doom' }; }
};
/* auto-resolved fight vs. a beast that has no persistent group (Evil Bitch) */
CE.autoFight = function (S, defGroup, attSide, defSide) {
  const cmb = S.cmb = { att: attSide, def: defSide, kind: 'beast', actor: -1, round: 0, attrs: [], wins: [0, 0], log: [], done: false, auto: true, ranged: false };
  const fa = CE.sideFlags(S, attSide), fd = CE.sideFlags(S, defSide); attSide.fl = fa; defSide.fl = fd; attSide.role = 'att'; defSide.role = 'def'; cmb.firstFlag = 'att';
  let guard = 0; while (!cmb.done && guard++ < 6) { if (cmb.wins[0] >= 2 || cmb.wins[1] >= 2 || cmb.round >= 3) { cmb.done = true; break; } const pi = CE.pickInfo(S), lg = pi.lg; const pick = lg.length === 1 ? lg[0] : (CE.aiAttr ? CE.aiAttr(S, pi.who, lg) : lg[0]); CE.rollRound(S, pick); }
  const won = cmb.wins[0] > cmb.wins[1]; const log = cmb.log; S.cmb = null;
  CE.ev(S, { t: 'fightEnd', attWon: won, log, kind: 'beast', att: attSide.groups, def: [] });
  S.lastFight = { att: attSide.groups.slice(), def: [], attWon: won, log, kind: 'beast', actor: -1, attOwner: attSide.owner, defOwner: -1, attNames: attSide.cr.map(u => CE.def(S, u).name), defNames: [CE.awName(S)] };
  return won;
};
/* the Emperor moves 3 spaces toward the declared Necromancer (his squad or his Crystal, whichever is closer) and fights whatever stands in his path */
CE.emperorAct = function (S) {
  const em = S.groups[S.aw.g]; if (!em) return;
    const f = S.aw.focus; if (f == null) return; const N = CE.playerGroups(S, f).find(x => x.slot === 'N');
    const tgts = [N && N.pos, S.lair[f].crystal].filter(Boolean).sort((a, b) => dist(a, em.pos) - dist(b, em.pos)); const tpos = tgts[0];
    for (let i = 0; i < 3 && S.groups[em.id] && !S.over; i++) {
      if (dist(em.pos, tpos) <= 1) { /* arrives: combat with the necro squad or crystal */
        if (tpos === S.lair[f].crystal && !(N && N.pos === tpos)) { CE.log(S, 'El Emperador destruye el Cristal de ' + S.players[f].name + '.'); CE.necroDead(S, f, null); break; }
        if (N) { const att = CE.mkSide(S, [em], 'att'); const def = CE.mkSide(S, [N], 'def'); def.its = []; const won = CE.autoFight(S, null, att, def); if (won) { CE.killGroup(S, N, null, {}); } else { CE.killGroup(S, em, f, {}); } break; } break;
      }
      const cand = nb(em.pos).sort((a, b) => dist(a, tpos) - dist(b, tpos)); const nxt = cand[0];
      if (!S.map.h[nxt] || !S.map.h[nxt].o) { const c2 = CE.drawTile(S); if (c2 == null) break; const d = CE.DEFS[S.cards[c2].def]; const pl = CE.eventPlacements(S, d.tile, nxt, 0).filter(o => o.cells.includes(nxt)).sort((x, y) => Math.min(...x.cells.map(c => dist(c, tpos))) - Math.min(...y.cells.map(c => dist(c, tpos))))[0]; if (pl) { pl.cells.forEach(kk => { const hh = S.map.h[kk]; if (hh && (hh.steel)) delete S.map.h[kk]; }); CE.applyTile(S, d.tile, pl.cells, 'excavate', -1, false); } else break; }
      em.pos = nxt; CE.ev(S, { t: 'beastMove', pos: nxt });
      CE.groupsAt(S, nxt).filter(g => g.id !== em.id).forEach(g => { if (!S.groups[g.id]) return; const att = CE.mkSide(S, [em], 'att'); const def = CE.mkSide(S, [g], 'def'); def.its = []; const won = CE.autoFight(S, null, att, def); if (won) CE.killGroup(S, g, null, {}); else { CE.killGroup(S, em, g.owner >= 0 ? g.owner : null, {}); } });
    }
};
/* cycle start: awakened evils act (before the first player's turn) */
CE.cycleStartAw = function (S) {
  if (S.over) return; const k = S.aw.k;
  if (S.aw.st === 'awake' && k === 'pit' && !S.aw.go) { S.aw.go = true; CE.log(S, 'El Foso de la Sombra Infinita está abierto: el primer nigromante que pise el Foso gana.'); CE.ev(S, { t: 'pitOpen' }); }
  if (S.aw.st !== 'awake') return;
  const live = CE.liveNecros(S);
  if (k === 'bitch') {
    const lowest = Math.min(...live.map(p => S.players[p].ke)); let c = live.filter(p => S.players[p].ke === lowest);
    const tgt = c.length > 1 ? c.map(p => [p, CE.d(S, 12)]).sort((a, b) => a[1] - b[1])[0][0] : c[0];
    const g = CE.playerGroups(S, tgt).find(x => x.slot === 'N');
    if (g) {
      CE.log(S, 'La Maldita Diosa aparece junto a ' + S.players[tgt].name + ' y combate a su escuadra de nigromante.', { shade: [g.pos] });
      CE.ev(S, { t: 'bitch', pos: g.pos });
      const att = CE.mkSide(S, [g], 'att'); att.its = []; att.tmpPen = {}; att.cr.forEach(u => { att.tmpPen[u] = [-3, 0, -3, 0, -3, 0]; });
      const def = CE.mkSide(S, [], 'def', { fixed: [27, 27, 27, 27, 27, 27] }); def.owner = -1;
      const won = CE.autoFight(S, null, att, def);
      if (won) { S.over = { winner: tgt, why: 'bitch' }; CE.log(S, S.players[tgt].name + ' derrota a la Diosa y gana la partida.'); } else CE.killGroup(S, g, null, {});
    }
  }
  if (k === 'goat') {
    const goat = S.groups[S.aw.g]; if (!goat) return;
    const dr = CE.d(S, 4); const dirv = [[0, -1], [1, 0], [0, 1], [-1, 0]][dr - 1]; CE.log(S, 'El Cabrón embiste hacia ' + ['el Norte', 'el Este', 'el Sur', 'el Oeste'][dr - 1] + '.');
    const best = live.slice().sort((a, b) => S.players[b].ke - S.players[a].ke)[0];
    for (let i = 0; i < 3; i++) {
      let cand = nb(goat.pos); const sc = (k2) => { const [x, y] = CE.px(k2, 1); return dirv[0] * x + dirv[1] * y; };
      cand.sort((a, b) => sc(b) - sc(a)); const tie = cand.filter(k2 => Math.abs(sc(k2) - sc(cand[0])) < 1e-6);
      if (tie.length > 1) {   // hex line is not straight: the Kill-Point leader (D12 on a tie) decides how the Goat moves
        let dec = best; { const mxk = S.players[best].ke, tied = live.filter(x => S.players[x].ke === mxk); if (tied.length > 1) { let rr; do { rr = tied.map(x => [x, CE.d(S, 12)]); } while (rr.filter(y => y[1] === Math.max(...rr.map(z => z[1]))).length > 1); dec = rr.sort((x, y) => y[1] - x[1])[0][0]; } }
        const foe = live.find(x => x !== dec); const FN = foe != null && CE.playerGroups(S, foe).find(x => x.slot === 'N'); const tg = FN ? FN.pos : (foe != null ? S.lair[foe].crystal : goat.pos);
        tie.sort((x, y) => dist(x, tg) - dist(y, tg)); cand = tie; }
      const nxt = cand[0]; const h = S.map.h[nxt];
      if (!h || !h.o) { if (h && (h.steel || h.lair != null)) break; const c2 = CE.drawTile(S); if (c2 == null) break; const d = CE.DEFS[S.cards[c2].def]; const pl = CE.eventPlacements(S, d.tile, nxt, 0).filter(o => o.cells.includes(nxt)).sort((x, y) => Math.max(...y.cells.map(sc)) - Math.max(...x.cells.map(sc)))[0]; if (!pl) break; CE.applyTile(S, d.tile, pl.cells, 'excavate', -1, false); }
      goat.pos = nxt; CE.ev(S, { t: 'beastMove', pos: nxt });
      nb(nxt).concat([nxt]).forEach(x => CE.groupsAt(S, x).forEach(g => { if (g.id === goat.id || g.beast || (g.owner >= 0 && CE.hasNecro(S, g) && g.slot === 'N')) return; CE.log(S, 'El Cabrón destripa una escuadra.', { shade: [g.pos] }); CE.ev(S, { t: 'death', pos: g.pos }); CE.creatures(S, g).forEach(u => S.cards[u].gone = 1); delete S.groups[g.id]; }));
      // necromancer squads with followers lose them when touched
      nb(nxt).forEach(x => CE.groupsAt(S, x).forEach(g => { if (g.owner >= 0 && g.slot === 'N') { /* necromancers cannot be eviscerated */ } }));
    }
  }
  if (k === 'emperor') {
    const em = S.groups[S.aw.g]; if (!em) return; const r = CE.setEmperorFocus(S, true);
    if (r && r.ask != null) { S.pend = { t: 'efocus', who: r.ask, opts: r.live.slice() }; return 'pend'; }
    CE.emperorAct(S);
  }
  CE.checkWin(S);
};

/* Protectors (Black Diamond): react to player movement, approach and attack nearby squads, then return to their spawn pit if victorious */
CE.protActivate = function (S) {
  const ps = Object.values(S.groups).filter(g => g.owner < 0 && g.prot && !g.beast && !g.inert && g.pos && CE.creatures(S, g).length);
  for (const g of ps) {
    if (!S.groups[g.id] || S.over) continue; const u0 = CE.creatures(S, g)[0]; const d = CE.def(S, u0);
    const range = /automatically attacks any adjacent/i.test(d.text) ? 1 : 2;
    const tg = Object.values(S.groups).filter(t => t.owner >= 0 && t.pos && dist(t.pos, g.pos) <= range).sort((a, b) => dist(a.pos, g.pos) - dist(b.pos, g.pos))[0];
    if (!tg) continue;
    if (/roll D4: 1-2/i.test(d.text) && CE.d(S, 4) <= 2) { CE.log(S, d.name + ' sigue dormido.', { shade: [g.pos] }); continue; }
    g.home = g.home || g.pos;
    if (dist(g.pos, tg.pos) > 1) CE.stepToward(S, g, tg.pos, CE.moveRate(S, u0) || 3);
    if (!S.groups[g.id] || !S.groups[tg.id] || dist(g.pos, tg.pos) > 1) { if (S.groups[g.id] && g.home) g.pos = g.home; continue; }
    CE.log(S, 'El Protector ' + d.name + ' se activa y ataca a ' + S.players[tg.owner].name + '.', { shade: [g.pos, tg.pos] }); CE.ev(S, { t: 'beastMove', pos: g.pos });
    if (/eats 1 small/i.test(d.text)) { const smalls = CE.creatures(S, tg).filter(x => CE.def(S, x).size === 'S' && ['creature', 'necro'].includes(CE.def(S, x).kind)); const sm = smalls.find(x => CE.def(S, x).kind === 'necro') || smalls[0];   /* FAQ: Old Mold Mouth does not say "except Necromancers": it CAN eat a Necromancer */
      if (sm != null) { CE.log(S, d.name + ' devora a ' + CE.def(S, sm).name + '.'); if (CE.def(S, sm).kind === 'necro') { CE.killCreatures(S, [[tg, sm]], null); if (!S.groups[tg.id]) continue; } else { tg.cards = tg.cards.filter(x => x !== sm); if (!CE.creatures(S, tg).length) { CE.killGroup(S, tg, null, {}); continue; } } } }
    const att = CE.mkSide(S, [g], 'att'), def = CE.mkSide(S, [tg], 'def'); const won = CE.autoFight(S, null, att, def);
    if (won) { CE.killGroup(S, tg, null, {}); if (S.groups[g.id]) { g.pos = g.home; CE.ev(S, { t: 'beastMove', pos: g.pos }); } }
    else { if (/earns 10 Gore/i.test(d.text)) { const N = Object.values(S.groups).find(x => x.owner === tg.owner && x.slot === 'N'); if (N) N.res[1] += 10; } CE.killGroup(S, g, tg.owner, {}); }
  }
};
})(typeof window !== 'undefined' ? window : globalThis);
