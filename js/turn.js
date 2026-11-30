/* Cave Evil digital – turn flow, actions, legal action generation */
(function (root) {
'use strict';
const CE = root.CE;
const { nb, dist } = CE;
const DECKS = ['b', 'c', 's', 'a'];

const P_ = (S) => S.players[S.turn];
const T_ = (S) => P_(S).t;
const nGroup = (S, p) => CE.playerGroups(S, p).find(g => g.slot === 'N');

/* ---------- turn begin / end ---------- */
// a newly hired / subdued squad that stands next to wandering monsters must immediately Combat, Hire or Subdue them
CE.mustFight = function (S, p) {
  return Object.values(S.groups).find(g => g.must && g.owner === p && g.pos && CE.canAct(S, g) && !g.trapped && CE.adjHostiles(S, g).some(h => h.owner < 0 && CE.attackOK(S, [g.id], h, 'combat'))) || null;
};
CE.startTurn = function (S) {
  const p = S.turn, P = S.players[p]; S.turnNo++;
  P.t = { nm: false, med: false, inv: [], invoked: false, conj: false, invMoved: false };
  Object.values(S.groups).filter(g => g.mc && g.owner === p).forEach(g => {   // Mind Control expiry
    if (g.mc.left > 0) { g.mc.left--; return; } const o = g.mc.o, sl = g.mc.slot; delete g.mc;
    if (!S.players[o] || !S.players[o].alive) { g.owner = -1; g.slot = null; g.wm = true; return; }
    const free = CE.freeSlots(S, o); g.owner = o; g.slot = free.includes(sl) ? sl : (free[0] || null); if (!g.slot) { g.owner = -1; g.wm = true; }
    CE.log(S, 'El control mental sobre una escuadra termina.', { shade: [g.pos] });
  });
  CE.playerGroups(S, p).forEach(g => {
    g.noAct = false; g.canStep = null; g.must = false; g.hh = 0;
    if (g.frozen > 0) { g.noAct = true; g.frozen--; }
    CE.creatures(S, g).forEach(u => { S.cards[u].mu = g.noAct ? 99 : 0; S.cards[u].ac = g.noAct ? 1 : 0; });
  });
  CE.log(S, 'Turno de ' + P.name + ' (ciclo ' + S.cycle + ').', { start: true });
  CE.ev(S, { t: 'turn', p });
  S.ph = 'adj'; S.pend = null; S.pendFrom = null;
};
CE.endTurn = function (S) {
  const p = S.turn; CE.cleanFloor(S); Object.values(S.cards).forEach(c => { if (c.dup) delete c.dup; });
  CE.playerGroups(S, p).forEach(g => { g.canStep = null; });
  Object.values(S.groups).filter(g => g.mc && g.mc.eot && (g.owner === p || g.mc.refl)).forEach(g => {   // Peon Mind Control ends with the turn
    const m = g.mc, o = m.o; delete g.mc; const home = S.groups[m.home];
    if (home && home.owner === o && CE.fits(S, home.cards.concat(g.cards)) && home.pos === g.pos) { home.cards = home.cards.concat(g.cards); delete S.groups[g.id]; return; }
    const free = CE.freeSlots(S, o); if (S.players[o].alive && free.length) { g.owner = o; g.slot = free[0]; } else { g.owner = -1; g.slot = null; g.wm = true; }
  });
  CE.checkTrack(S, true); CE.checkWin(S); if (S.over) return;
  const order = CE.seats(S).filter(x => S.players[x].alive);
  const seats = CE.seats(S); const nxtSeat = seats.slice(seats.indexOf(p) + 1).find(x => S.players[x].alive);   // next living player clockwise (a player may have died during his own turn)
  if (nxtSeat == null) { // cycle ends
    if (!(S.opts.long && S.invCycle)) CE.eyeAdvance(S, 1); S.invCycle = false; Object.values(S.groups).forEach(o => { if (o.claw && --o.claw.n <= 0) o.claw = null; }); S.gas = (S.gas || []).map(z => ({ cells: z.cells, left: z.left - 1 })).filter(z => z.left > 0); S.cycle++; CE.log(S, 'Fin del ciclo. El Ojo de Sangre avanza (' + S.eye + ').', { cycle: true });
    CE.checkTrack(S, true); if (S.over) return;
    if (CE.cycleStartAw(S) === 'pend') { S.aw.nextTurn = order[0]; return; }   // a human Emperor-leader must declare the Emperor's target first
    CE.checkTrack(S, true); if (S.over) return;
    S.turn = order[0];
  } else S.turn = nxtSeat;
  CE.startTurn(S);
};

/* hostile pairs for phase 1 */
CE.adjTargets = function (S) {
  const p = S.turn, out = [];
  CE.playerGroups(S, p).forEach(g => { if (!CE.canAct(S, g) || !g.pos) return; CE.adjHostiles(S, g).filter(h => !h.beast).forEach(h => out.push({ g: g.id, tgt: h.id })); });
  return out;
};

/* progress the state machine */
CE.advance = function (S) {
  for (let guard = 0; guard < 40; guard++) {
    if (S.over) { S.ph = 'over'; S.pend = null; S.cmb = null; return; }
    if (!S.cmb && !S.over && S.players[S.turn] && !S.players[S.turn].alive && (!S.pend || S.pend.who === S.turn || S.pend.p === S.turn)) { S.pend = null; CE.endTurn(S); continue; }   // the player on turn died: his turn is over
    if (S.pend || S.cmb) return;
    if (CE.eyesCheck) CE.eyesCheck(S);
    if (S.over) continue;
    if (S.ph === 'adj') {
      if (CE.adjTargets(S).length) return;
      S.ph = 'conj'; S.pend = { t: 'conj', who: S.turn }; return;
    }
    if (S.ph === 'ev') {
      if (CE.runEvents(S)) { if (S.over) continue; CE.endTurn(S); continue; } else continue;
    }
    if (S.ph === 'sq' || S.ph === 'conj') return;
    return;
  }
};

/* ---------- invoke ---------- */
CE.invokeDests = function (S, p, u) {
  const N = nGroup(S, p); const d = CE.def(S, u), out = [];
  // Tormentor: its squad may invoke Construct / Summon cards for the Necromancer, paying with its own squad's resources
  if (N && (d.deck === 'c' || d.deck === 's') && ['creature', 'item', 'spell', 'trinket'].includes(d.kind)) CE.playerGroups(S, p).filter(T => T.slot !== 'N' && T.pos && !T.trapped && CE.canAct(S, T) && CE.creatures(S, T).some(c => /^tormentor/i.test(CE.def(S, c).name)) && CE.canPay(S, T, CE.invCost(S, T, d))).forEach(T => {
    const tryT = (g) => { const cards = g.cards.concat([u]); return d.kind === 'creature' ? CE.fits(S, cards) : (CE.creatures(S, g).length && CE.canTake(S, g, u)); };
    if (tryT(T)) out.push({ k: 'g', g: T.id, s: T.id });
    CE.playerGroups(S, p).filter(g => g.id !== T.id && g.slot !== 'N' && g.pos && CE.isAdj(g.pos, T.pos)).forEach(g => { if (tryT(g)) out.push({ k: 'g', g: g.id, s: T.id }); });
    if (CE.isAdj(T.pos, N.pos) && tryT(N)) out.push({ k: 'N', g: N.id, s: T.id });
    if (d.kind === 'creature' && CE.freeSlots(S, p).length) nb(T.pos).forEach(k => { if (CE.openFree(S, k) && !(S.map.h[k].lair != null && S.map.h[k].lair !== p)) out.push({ k: 'new', pos: k, s: T.id }); }); });
  if (!N || S.players[p].t.med || !CE.canPay(S, N, CE.invCost(S, N, d))) return out;   // Invoke and Secondary Conjuration are alternative actions
  const isCr = d.kind === 'creature';
  const tryG = (g) => { const cards = g.cards.concat([u]); if (isCr ? CE.fits(S, cards) : (CE.creatures(S, g).length && CE.canTake(S, g, u))) return true; return false; };
  if (tryG(N)) out.push({ k: 'N', g: N.id });
  CE.playerGroups(S, p).filter(g => g.slot !== 'N' && g.pos && CE.isAdj(g.pos, N.pos)).forEach(g => { if (tryG(g)) out.push({ k: 'g', g: g.id }); });
  if (isCr && CE.freeSlots(S, p).length) nb(N.pos).forEach(k => { if (CE.openFree(S, k) && !(S.map.h[k].lair != null && S.map.h[k].lair !== p)) out.push({ k: 'new', pos: k }); });
  return out;
};
CE.canPay = (S, N, cost) => { const pool = CE.poolRes(S, N).res; return cost[0] <= pool[0] && cost[1] <= pool[1] && cost[2] <= pool[2]; };
// Necro Assistant (in or adjacent to the Necromancer's squad) lessens one resource cost of an Invocation by 1 (chosen in the caster's favour)
CE.invCost = function (S, N, d) {
  const cost = (d.cost || [0, 0, 0]).slice(); const n = Object.values(S.groups).filter(o => o.owner === N.owner && (o.id === N.id || CE.isAdj(o.pos, N.pos))).reduce((t, o) => t + CE.creatures(S, o).filter(c => /^necro assistant/i.test(CE.def(S, c).name)).length, 0);
  const pool = CE.poolRes(S, N).res; for (let k = 0; k < n; k++) { let bi = -1; for (let i = 0; i < 3; i++) if (cost[i] > 0 && (bi < 0 || (cost[i] > pool[i]) > (cost[bi] > pool[bi]) || ((cost[i] > pool[i]) === (cost[bi] > pool[bi]) && cost[i] > cost[bi]))) bi = i; if (bi >= 0) cost[bi]--; }
  return cost;
};
CE.invoke = function (S, p, u, dest) {
  const P = S.players[p], N = nGroup(S, p); if (!N || !P.hand.includes(u)) return 'no';
  const d = CE.def(S, u); if (!['creature', 'item', 'spell', 'trinket'].includes(d.kind)) return 'no';
  if (!CE.invokeDests(S, p, u).some(x => x.k === dest.k && x.g === dest.g && x.pos === dest.pos && x.s === dest.s)) return 'dest';
  const SRC = dest.s != null ? S.groups[dest.s] : N;
  const cost = CE.invCost(S, SRC, d); if (!CE.canPay(S, SRC, cost)) return 'cost';
  CE.payFrom(S, SRC, cost); P.hand.splice(P.hand.indexOf(u), 1);
  let tg; const T = P.t;
  if (dest.k === 'N') tg = N; else if (dest.k === 'g') tg = S.groups[dest.g];
  else { const slot = CE.freeSlots(S, p)[0]; tg = S.groups[CE.newGroup(S, { owner: p, slot, pos: dest.pos, cards: [] })]; }
  tg.cards.push(u);
  const isCr = d.kind === 'creature';
  if (isCr) { CE.creatures(S, tg).forEach(c => { if (c === u) { S.cards[c].mu = 0; S.cards[c].ac = 0; } }); if (dest.k === 'new') CE.pickupAt(S, tg, tg.pos); CE.eyeAdvance(S, 1); S.invCycle = true; }
  if (dest.s != null) { CE.markActed(S, SRC); CE.log(S, 'Tormentor invoca para el nigromante.'); } else T.invoked = true;
  if (isCr && tg.slot !== 'N') { if (T.nm) CE.endMove(S, tg); else if (!T.inv.includes(tg.id)) T.inv.push(tg.id); }   // creature invokes only (FAQ)
  CE.log(S, P.name + ' invoca ' + d.name + (dest.k === 'new' ? ' (nueva escuadra ' + tg.slot + ')' : '') + '.', { shade: [tg.pos] });
  CE.ev(S, { t: 'invoke', g: tg.id, u, pos: tg.pos });   // the Blood Eye is checked at the end of the turn
  return null;
};
/* after the necromancer's squad moved */
const lockInvoked = (S, p) => { const T = S.players[p].t; T.nm = true; T.inv.forEach(id => { if (S.groups[id]) CE.endMove(S, S.groups[id]); }); T.inv = []; };
/* Necromancer "Once per Game" powers (rulebook p.28): usable at any time of his own turn (even before any action, they do not use the squad's action) and, on another player's turn, when he is engaged (see launch) */
CE.necroOnce = (S, p) => { const N = Object.values(S.groups).find(g => g.owner === p && g.slot === 'N'); if (!N || !N.pos) return null; const u = N.cards.find(x => CE.def(S, x).kind === 'necro' && /^(once|one) per game/i.test(CE.def(S, x).text || '') && !S.cards[x].used); return u == null ? null : { N, u, nm: CE.def(S, u).name }; };
CE.abilityOpts = function (S, p) {
  const out = []; const o = CE.necroOnce(S, p); if (!o) return out; const { N, nm } = o;
  if (/psychomancer/i.test(nm)) { const tg = CE.psychoTargets(S, p, N); if (tg.length) out.push({ a: 'ability', val: tg.reduce((s, x) => s + (x.owner === p ? -2 : 1) * CE.creatures(S, x).length + (CE.hasNecro(S, x) && x.owner !== p ? 5 : 0), 0) }); }
  else if (/black wizard/i.test(nm)) { if (CE.freeSlots(S, p).length && nb(N.pos).some(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length)) out.push({ a: 'ability', split: true, val: 0 }); }
  else if (/rotten magi/i.test(nm)) { if (CE.teleCells(S, p, N).length) out.push({ a: 'ability', tele: true, val: 0 }); }
  else if (/ice dead/i.test(nm)) CE.iceTargets(S, p, N).forEach(x => out.push({ a: 'ability', t: x.id, val: CE.creatures(S, x).length }));
  return out;
};
/* abilities a defender may use when attacked (kinds: psycho, ice (per attacking squad), tele, split) */
CE.defAbilities = function (S, p, atkIds, tg) {
  const o = CE.necroOnce(S, p); if (!o) return []; const { N, nm } = o; const out = []; const atk = atkIds.map(i => S.groups[i]).filter(Boolean);
  if (/psychomancer/i.test(nm)) { const tgs = CE.psychoTargets(S, p, N); if (tgs.some(x => atkIds.includes(x.id) || x.id === tg.id)) out.push({ ab: 'psycho' }); }
  else if (/ice dead/i.test(nm)) { const it = CE.iceTargets(S, p, N); atk.filter(x => it.includes(x)).forEach(x => out.push({ ab: 'ice', t: x.id })); }
  else if (/rotten magi/i.test(nm)) { if (tg.id === N.id && CE.teleCells(S, p, N).length) out.push({ ab: 'tele' }); }
  else if (/black wizard/i.test(nm)) { if (tg.id === N.id && CE.abilityOpts(S, p).some(x => x.split)) out.push({ ab: 'split' }); }
  return out;
};
/* perform an ability (shared by own-turn use and defensive use); returns an error string or null */
CE.doAbility = function (S, p, a) {
  const o = CE.necroOnce(S, p); if (!o) return 'bad'; const { N, u: nu, nm } = o; const P = S.players[p];
  if (/black wizard/i.test(nm)) {
    const slot = CE.freeSlots(S, p)[0]; const hx = nb(N.pos).find(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length); if (slot == null || !hx) return 'bad';
    S.cards[nu].def = 'm06'; const u2 = CE.mk(S, 'm07'); CE.newGroup(S, { owner: p, slot, pos: hx, cards: [u2] });
    CE.log(S, P.name + ' divide al Mago Negro en dos magos menores.', { shade: [N.pos, hx] });
  } else if (/psychomancer/i.test(nm)) {
    const tg = CE.psychoTargets(S, p, N); if (!tg.length) return 'bad';
    CE.log(S, P.name + ' desata el Psicomante de Fuego: destruye todo a 1 casilla.', { shade: [N.pos].concat(tg.map(x => x.pos)) }); S.cards[nu].used = 1; S.cards[nu].usedAt = S.turnNo; S.cards[nu].usedBy = p; tg.forEach(x => { if (S.groups[x.id]) CE.killGroup(S, x, p, {}); }); return null;
  } else if (/ice dead/i.test(nm)) {
    const t = S.groups[a.t]; if (!t || !CE.iceTargets(S, p, N).includes(t)) return 'bad'; const slot = CE.freeSlots(S, p)[0];
    t.owner = p; t.slot = slot; t.dig = null; CE.creatures(S, t).forEach(u => { S.cards[u].mu = 99; S.cards[u].ac = 1; });
    CE.log(S, P.name + ' seduce y controla para siempre una escuadra enemiga.', { shade: [t.pos] });
  } else if (/rotten magi/i.test(nm)) {
    const k = a.k; if (!CE.teleCells(S, p, N).includes(k)) return 'bad'; const from = N.pos; N.pos = k; N.dig = null; CE.pickupAt(S, N, k);
    if (p === S.turn && P.t) lockInvoked(S, p); CE.log(S, P.name + ' se teletransporta con el Rotten Magi.', { shade: [from, k] }); CE.ev(S, { t: 'move', g: N.id, from, to: k, path: [from, k], p });
  } else return 'bad';
  S.cards[nu].used = 1; S.cards[nu].usedAt = S.turnNo; S.cards[nu].usedBy = p; return null;
};


/* ---------- "threatened by that player": a Necromancer's Once-per-Game power may also answer hostile spells and collapses (rulebook p.28) ---------- */
CE.threatOpts = function (S, q, kind, ctx) {
  const o = CE.necroOnce(S, q); if (!o) return []; const { N, nm } = o; const src = ctx.src; const out = [];
  if (/rotten magi/i.test(nm)) { if (kind === 'collapse' && ctx.cells.includes(N.pos) && CE.teleCells(S, q, N).length) out.push({ ab: 'tele' }); }
  else if (/psychomancer/i.test(nm)) { if (src && src.pos && CE.psychoTargets(S, q, N).some(x => x.id === src.id)) out.push({ ab: 'psycho' }); }
  else if (/ice dead/i.test(nm)) { if (src && src.slot !== 'N' && CE.iceTargets(S, q, N).some(x => x.id === src.id)) out.push({ ab: 'ice', t: src.id }); }
  return out;
};
/* the AI answers a threat / an attack with its Necromancer's once-per-game power only if its learned policy says so (every option, including "do nothing", is scored and sampled) */
CE.aiThreatPick = function (S, q, opts, kind, ctx) {
  const o = CE.necroOnce(S, q); if (!o) return null; const { N } = o; const src = ctx.src; const options = [{ v: null, f: {} }];
  for (const x of opts) {
    if (x.ab === 'tele') { const cs = CE.teleCells(S, q, N); const foes = Object.values(S.groups).filter(g => g.pos && g.owner !== q && !g.beast && !g.inert);
      const score = k => Math.min(99, ...foes.map(g => CE.dist(g.pos, k))) * 2 - (ctx.cells.includes(k) ? 99 : 0) - CE.dist(k, S.lair[q].crystal) * 0.3; cs.sort((a, b) => score(b) - score(a));
      cs.slice(0, 3).forEach(k => options.push({ v: { ab: 'tele', k }, f: { pTele: 1, kThr: 1, cTele: score(k) / 6 } })); }
    if (x.ab === 'psycho') { const tg = CE.psychoTargets(S, q, N); const gain = tg.reduce((t, g) => t + (g.owner === q ? -2 : 1) * CE.creatures(S, g).length + (g.owner !== q && CE.hasNecro(S, g) ? 5 : 0), 0); options.push({ v: { ab: 'psycho' }, f: { pPsy: 1, kThr: 1, gPsy: gain / 2 } }); }
    if (x.ab === 'ice') options.push({ v: { ab: 'ice', t: x.t }, f: { pIce: 1, kThr: 1, gIce: src ? CE.creatures(S, src).length / 2 : 0 } });
  }
  return CE.AI.opt(S, q, options);
};
CE.aiDefPick = function (S, q, abs, atkIds, tg) {
  const o = CE.necroOnce(S, q); if (!o) return null; const { N } = o; const atk = atkIds.map(i => S.groups[i]).filter(Boolean);
  let odds = 0.5; try { const A = CE.AI; if (A && A.sidesOdds) odds = A.sidesOdds(S, CE.mkSide(S, atk, 'att'), CE.mkSide(S, [tg], 'def')); } catch (e) { odds = 0.5; }   // attacker's chance
  const options = [{ v: null, f: {} }];
  for (const x of abs) {
    if (x.ab === 'psycho') { const tgs = CE.psychoTargets(S, q, N); const gain = tgs.reduce((t, g) => t + (g.owner === q ? -2 : 1) * CE.creatures(S, g).length + (g.owner !== q && CE.hasNecro(S, g) ? 5 : 0), 0); options.push({ v: { ab: 'psycho' }, f: { pPsy: 1, gPsy: gain / 2, dOdds: odds - 0.5 } }); }
    if (x.ab === 'ice') { const t = S.groups[x.t]; if (t) options.push({ v: { ab: 'ice', t: x.t }, f: { pIce: 1, gIce: CE.creatures(S, t).length / 2, dOdds: odds - 0.5 } }); }
    if (x.ab === 'tele') { const cs = CE.teleCells(S, q, N); const foes = Object.values(S.groups).filter(g => g.pos && g.owner !== q && !g.beast && !g.inert); const sc = k => Math.min(99, ...foes.map(g => CE.dist(g.pos, k))) - CE.dist(k, S.lair[q].crystal) * 0.3; cs.sort((a, b) => sc(b) - sc(a)); cs.slice(0, 3).forEach(k => options.push({ v: { ab: 'tele', k }, f: { pTele: 1, cTele: sc(k) / 6, dOdds: odds - 0.5 } })); }
  }
  return CE.AI.opt(S, q, options);
};
CE.threatGate = function (S, p, a, kind, src, cells) {
  const done = (a.thrDone || []).slice(); const owners = new Set();
  if (kind === 'collapse') cells.forEach(k => CE.groupsAt(S, k).forEach(g => { if (g.owner >= 0 && g.owner !== p) owners.add(g.owner); }));
  else Object.values(S.groups).forEach(g => { if (g.owner >= 0 && g.owner !== p && g.pos && src && g.pos && CE.dist(g.pos, src.pos) <= 5) owners.add(g.owner); });
  for (const q of owners) {
    if (done.includes(q)) continue; const opts = CE.threatOpts(S, q, kind, { src, cells: cells || [] }); done.push(q); if (!opts.length) continue;
    if (S.players[q].ai) { const pick = CE.aiThreatPick(S, q, opts, kind, { src, cells: cells || [] }); if (pick) { CE.log(S, S.players[q].name + ' responde a la amenaza con el poder de su nigromante.', { shade: src ? [src.pos] : [] }); CE.doAbility(S, q, pick); if (!S.groups[src.id] || S.groups[src.id].owner !== p) return 'fizzle'; } continue; }
    S.pend = { t: 'defbomb', who: q, p, atkIds: [], tgtId: src.id, kind: 'thr', bombs: [], abs: opts, thr: { cont: Object.assign({}, a, { thrDone: done.slice() }), saved: S.pend, src: src.id } };
    return 'pend';
  }
  return null;
};
CE.thrResume = function (S, pd, a) {
  const q = pd.who, th = pd.thr; S.pend = null;
  if (a.ab) { const ok = (pd.abs || []).some(x => x.ab === a.ab && (a.ab !== 'ice' || x.t === a.t)); if (!ok) return (S.pend = pd, 'bad'); const r = CE.doAbility(S, q, a); if (r) return (S.pend = pd, r); }
  S.pend = th.saved || null; const sg = S.groups[th.src];
  if (a.ab && (!sg || sg.owner !== pd.p)) { CE.log(S, 'La acción se desvanece.'); if (th.saved) { S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; } return null; }
  return CE._apply(S, th.cont);
};

/* ---------- conjuration ---------- */
CE.drawChoice = function (S, p, deck, fromDisc) {
  const P = S.players[p];
  if (fromDisc) { const u = S.disc[deck].pop(); if (u == null) return null; P.hand.push(u); CE.log(S, P.name + ' roba ' + CE.def(S, u).name + ' del descarte (' + CE.DECKNAME[deck] + ').'); return u; }
  let guard = 0, u;
  do { u = CE.drawConj(S, deck); if (u == null) break; if (CE.def(S, u).kind === 'event') { P.evq.push({ type: 'c', u }); CE.log(S, P.name + ' roba un Evento (' + CE.def(S, u).name + ').'); u = null; } } while (u == null && guard++ < 100);
  return u;
};
CE.cardRes = (S, u) => { const c = CE.def(S, u).cost || [0, 0, 0]; return [0, 1, 2].filter(i => c[i] > 0); };

/* ---------- helper: complete attack launch ---------- */
CE.launch = function (S, p, atkIds, tgtId, kind) {
  atkIds.forEach(id => { const g = S.groups[id]; if (g) CE.creatures(S, g).forEach(u => S.cards[u].mu = 99); });
  const tg = S.groups[tgtId];
  CE.log(S, S.players[p].name + (kind === 'subdue' ? ' intenta someter' : kind === 'ranged' ? ' ataca a distancia' : ' ataca') + ' a ' + (tg.owner >= 0 ? 'una escuadra de ' + S.players[tg.owner].name : 'monstruos errantes') + '.', { shade: [tg.pos].concat(atkIds.map(i => S.groups[i].pos)) });
  S.pendFrom = null;
  const bm = kind === 'combat' && tg.owner >= 0 ? CE.defBombs(S, tg) : [];
  let abs = tg.owner >= 0 && !S.players[tg.owner].ai && kind !== 'subdue' ? CE.defAbilities(S, tg.owner, atkIds, tg) : [];
  if (tg.owner >= 0 && S.players[tg.owner].ai && kind !== 'subdue') {   // the AI also answers an attack with its Necromancer's Once-per-Game power when it pays off
    const q = tg.owner; const ab2 = CE.defAbilities(S, q, atkIds, tg); const pick = ab2.length ? CE.aiDefPick(S, q, ab2, atkIds, tg) : null;
    if (pick) { CE.log(S, S.players[q].name + ' responde al ataque con el poder de su nigromante.', { shade: [tg.pos] }); CE.doAbility(S, q, pick);
      const atk2 = atkIds.filter(i => S.groups[i] && S.groups[i].owner === p); const tg2 = S.groups[tgtId];
      const still = tg2 && atk2.length && tg2.owner === q && (kind === 'ranged' ? CE.dist(S.groups[atk2[0]].pos, tg2.pos) <= 8 : atk2.every(i => CE.isAdj(S.groups[i].pos, tg2.pos)));
      if (!still) { CE.log(S, 'El ataque se desvanece.'); return; } atkIds = atk2; } }
  if (bm.length || abs.length) {   // the defender, engaged in combat, may detonate a bomb it carries before the fight
    if (S.players[tg.owner].ai) { const bu = CE.AI.opt(S, tg.owner, [{ v: null, f: {} }].concat(bm.map(u => ({ v: u, f: { bBomb: 1, gBomb: (CE.bombGain(S, tg.owner, tg, u) - 2) / 2 } })))); if (bu != null) { CE.log(S, S.players[tg.owner].name + ' detona ' + CE.def(S, bu).name + ' al ser atacado.', { shade: [tg.pos] }); CE.detonate(S, tg.owner, tg, bu); } }
    else { S.pend = { t: 'defbomb', who: tg.owner, p, atkIds, tgtId, kind, bombs: bm, abs }; return; } }
  CE.launchRest(S, p, atkIds, tgtId, kind);
};
CE.launchRest = function (S, p, atkIds, tgtId, kind) {
  atkIds = atkIds.filter(id => S.groups[id] && CE.creatures(S, S.groups[id]).length); const tg = S.groups[tgtId]; if (!tg || !atkIds.length) { CE.log(S, 'El combate no llega a producirse.'); return; }
  const r = CE.attackSides(S, atkIds, tgtId, kind === 'subdue' ? (CE.isAdj(S.groups[atkIds[0]].pos, S.groups[tgtId].pos) ? 'combat' : 'ranged') : kind);
  if (kind === 'combat' && CE.planChain(S, p, atkIds, tgtId, r)) return;
  CE.startFight(S, { att: r.attSide, def: r.defSide, kind: kind === 'subdue' ? 'subdue' : kind, actor: p, ranged: r.ranged, defRanged: r.defRanged, rangedBegin: r.rangedBegin });
};
/* Attacktite (fights each defending creature separately) and High Hellion (attacks all adjacent enemy squads separately): chained fights */
CE.planChain = function (S, p, atkIds, tgtId, r) {
  const atkG = atkIds.map(id => S.groups[id]).filter(Boolean); const has = re => atkG.some(g => CE.creatures(S, g).some(u => re.test(CE.def(S, u).name)));
  const hell = has(/^high hellion/i), att8 = has(/^attacktite/i); if (!hell && !att8) return false;
  let q = [];
  if (hell) { const tg = S.groups[tgtId]; const others = Object.values(S.groups).filter(o => o.id !== tg.id && o.owner >= 0 && o.owner !== p && o.pos && !o.beast && !o.inert && !o.prot && !o.trapped && CE.creatures(S, o).length && atkG.some(a => CE.isAdj(a.pos, o.pos)));
    q = [tg].concat(others).map(o => ({ g: o.id, only: null })); if (q.length < 2) { if (!att8) return false; q = []; } }
  if (!q.length && att8) {
    const dcr = r.defSide.cr; if (dcr.length < 2 || r.defSide.fixed) return false;
    let ok = false; try { const A = CE.AI; if (A && A.sidesOdds) { const pc = A.sidesOdds(S, CE.mkSide(S, atkG, 'att'), CE.mkSide(S, r.defSide.groups.map(id => S.groups[id]), 'def')); let ps = 1; dcr.forEach(u => { const dg = r.defSide.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(u)); if (dg) ps *= A.sidesOdds(S, CE.mkSide(S, atkG, 'att'), CE.mkSide(S, [dg], 'def', { only: [u] })); }); ok = ps > pc; } } catch (e) { ok = false; }
    if (!ok) return false;
    dcr.slice().sort((x, y) => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, y, i), 0) - [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, x, i), 0)).forEach(u => { const dg = r.defSide.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(u)); if (dg) q.push({ g: dg.id, only: u }); });
    if (q.length < 2) return false; }
  S.chain = { actor: p, atk: atkIds.slice(), q, hell, lost: false };
  CE.log(S, hell ? 'High Hellion ataca por separado a ' + q.length + ' escuadras.' : 'Attacktite combate por separado contra cada criatura.');
  CE.nextChain(S); return true;
};
CE.nextChain = function (S) {
  const ch = S.chain; if (!ch || S.cmb) return;
  const atk = ch.atk.map(id => S.groups[id]).filter(Boolean);
  while (ch.q.length && atk.length) { const e = ch.q.shift(); const dg = S.groups[e.g]; if (!dg || (e.only != null && !dg.cards.includes(e.only)) || !CE.creatures(S, dg).length) continue;
    const att = CE.mkSide(S, atk, 'att'), def = CE.mkSide(S, [dg], 'def', e.only != null ? { only: [e.only] } : {});
    CE.startFight(S, { att, def, kind: 'combat', actor: ch.actor, chain: true }); return; }
  S.chain = null;
  if (ch.lost) atk.forEach(g => { if (S.groups[g.id]) CE.killGroup(S, g, null, { victors: [] }); });   // High Hellion: killed, it completes its attacks and then dies
};
CE.launchCrystal = function (S, p, gid, e) {
  const g = S.groups[gid]; if (e == null) e = (CE.crystalFoes(S, p, g)[0]);
  const att = CE.mkSide(S, [g], 'att'); const ck = S.lair[e].crystal;
  const dg = Object.values(S.groups).filter(x => x.owner === e && x.pos && !x.trapped && (x.pos === ck || CE.isAdj(x.pos, ck)));   // stacked / flanking defenders add to the crystal's 12s
  const def = CE.mkSide(S, dg, 'def'); def.extra = [12, 12, 12, 12, 12, 12]; def.owner = e;
  let rng = false; if (!CE.isAdj(g.pos, ck)) { rng = true; const inf = (CE.rangedInfo(S, g, ck) || []).map(x => x.u); att.cr = att.cr.filter(u => inf.includes(u)); }   // ranged attack on the crystal: only the ranged creatures fight
  g && CE.creatures(S, g).forEach(u => S.cards[u].mu = 99);
  CE.log(S, S.players[p].name + ' ataca el Cristal Ctónico de ' + S.players[e].name + '.', { shade: [S.lair[e].crystal, g.pos] });
  S.pendFrom = null;
  CE.startFight(S, { att, def, kind: 'crystal', actor: p, target: { owner: e }, ranged: rng });
};
/* Psychomancer: EVERYTHING adjacent dies - friendly squads and enemy Necromancers included (rulebook p.28); only his own squad is spared. Awakened Evils are immune, except the awakened Statue (FAQ) */
CE.psychoTargets = (S, p, N) => Object.values(S.groups).filter(x => x.pos && x.id !== N.id && CE.isAdj(x.pos, N.pos) && (!x.beast || (x.beast === 'statue' && !x.inert)) && CE.creatures(S, x).length);
CE.iceTargets = (S, p, N) => CE.freeSlots(S, p).length ? Object.values(S.groups).filter(x => x.owner >= 0 && x.owner !== p && x.slot !== 'N' && !x.beast && !x.trapped && x.pos && dist(x.pos, N.pos) <= 3) : [];
CE.teleCells = (S, p, N) => { const out = []; for (const k in S.map.h) { const h = S.map.h[k]; if (h && h.o && !h.pit && dist(k, N.pos) <= 5 && k !== N.pos && !CE.groupsAt(S, k).length && !(S.floor[k] && false)) out.push(k); } return out; };
CE.attackOK = (S, atkIds, tg, kind) => { const cr = CE.creatures(S, tg); if (kind === 'subdue') { const a0 = S.groups[atkIds[0]]; return !!a0 && CE.freeSlots(S, a0.owner).length > 0; }   // subduing needs an empty Control Card
  if (!cr.length) return true; const fl = (u, f) => CE.def(S, u).fx.flags[f];
  if (atkIds.length < 2 && cr.some(u => fl(u, 'noSingle'))) return false;   // "can't be attacked by a single squad"
  if (kind === 'ranged' && cr.every(u => fl(u, 'immRanged'))) return false;   // immune to ranged
  return true; };
CE.necroMoveLocked = (S, p) => !!S.players[p].t.invMoved;   // a squad that received a new creature already moved this turn
CE.crystalFoes = (S, p, g) => CE.foes(S, p).filter(e => { const ck = S.lair[e].crystal; return g.pos && (CE.isAdj(g.pos, ck) || (CE.rangedInfo(S, g, ck) && CE.hasLOS(S, g.pos, ck, g))); });
CE.crystalTargets = function (S, p) {
  return CE.playerGroups(S, p).filter(g => g.pos && CE.canAct(S, g) && CE.crystalFoes(S, p, g).length);
};

/* ---------- apply an action ---------- */
/* a squad with no creature left (taken by Override Lord, swapped by Demonic Wind...) cannot exist: its items and resources fall to the floor */
CE.sweepEmpty = function (S) {
  if (S.cmb) return;
  for (const g of Object.values(S.groups)) {
    if (g.owner < 0 || g.inert || g.beast || !g.pos || CE.creatures(S, g).length || CE.hasNecro(S, g)) continue;
    CE.floorRes(S, g.pos, g.res); g.cards.forEach(u => CE.floorCard(S, g.pos, u)); CE.log(S, 'La escuadra ' + (g.slot || '') + ' se queda sin criaturas: sus objetos caen al suelo.', { shade: [g.pos] }); delete S.groups[g.id];
  }
};
CE.apply = function (S, a) {
  let err; try { err = CE._apply(S, a); } catch (ex) { err = 'exception'; CE.errors = (CE.errors || 0) + 1; CE.lastError = ex; if (CE.debug) throw ex; if (S.cmb && S.cmb.done) S.cmb = null; }
  if (!err && !S.over && (a.a === 'move' || a.a === 'step' || a.a === 'invoke' || a.a === 'use')) { try { CE.gorePulse(S); } catch (ex) { if (CE.debug) throw ex; } }
  if (!err && (a.a === 'move' || a.a === 'step') && !S.over) { try { CE.astralCheck(S, a.g); } catch (ex) { if (CE.debug) throw ex; } }
  if (!err && (a.a === 'move' || a.a === 'step') && !S.cmb && !S.over) { try { CE.protActivate(S); } catch (ex) { if (CE.debug) throw ex; } }
  if (!err && S.dq && S.dq.length) { try { CE.openDq(S); } catch (ex) { if (CE.debug) throw ex; } }
  if (!err) { try { CE.sweepEmpty(S); } catch (ex) { if (CE.debug) throw ex; } CE.checkWin(S); CE.advance(S); try { CE.sweepEmpty(S); } catch (ex) { if (CE.debug) throw ex; } if (!S.pend && !S.cmb && !S.over && S.ph === 'adj') CE.advance(S); }   // a sweep after advancing can remove the last adjacent target: move on
  return err;
};
CE._apply = function (S, a) {
  if (S.over) return 'over';
  const pd = S.pend; const p = pd ? pd.who : S.turn; const P = S.players[p];
  // ----- pending prompts -----
  if (pd) {
    switch (pd.t) {
      case 'startRes': {
        if (a.a !== 'startRes' || !a.r || a.r.reduce((x, y) => x + y, 0) !== 3 || a.r.some(v => v < 0)) return 'bad';
        const g = nGroup(S, pd.who); for (let i = 0; i < 3; i++) g.res[i] += a.r[i]; pd.done.push(pd.who);
        CE.log(S, S.players[pd.who].name + ' toma sus recursos iniciales.');
        const nxt = CE.seats(S).find(x => !pd.done.includes(x));
        if (nxt == null) { S.pend = null; CE.startTurn(S); } else pd.who = nxt;
        return null;
      }
      case 'conj': {
        if (a.a === 'skipConj') { S.pend = null; S.ph = 'sq'; return null; }
        if (a.a === 'draw') { if (!DECKS.includes(a.deck)) return 'bad'; let u = CE.drawChoice(S, p, a.deck, false); if (u == null) return 'empty';
          { const N0 = nGroup(S, p); if (N0 && N0.cards.some(c => /^lost spheroid/i.test(CE.def(S, c).name))) { const u2 = CE.drawChoice(S, p, a.deck, false);   // Lost Spheroid: draw 2, keep the better one, the other goes to the bottom of the deck
            if (u2 != null) { const sc = c => (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0) + (CE.def(S, c).kind === 'creature' ? 2 : 0); const keep = sc(u2) > sc(u) ? u2 : u, other = keep === u ? u2 : u; S.deck[a.deck].push(other); u = keep; CE.log(S, 'Esfera Perdida: roba 2 cartas y deja una al fondo del mazo.'); } } }
          S.pend = { t: 'keep', who: p, u, deck: a.deck }; CE.ev(S, { t: 'draw', p, deck: a.deck }); return null; }
        if (a.a === 'drawDisc') { if (!DECKS.includes(a.deck) || !S.disc[a.deck].length) return 'bad'; CE.drawChoice(S, p, a.deck, true); S.pend = null; S.ph = 'sq'; return null; }
        return 'bad';
      }
      case 'dpick': {
        if (a.a !== 'dpick' || !pd.cands.includes(a.u)) return 'bad'; const e = S.dq && S.dq[0]; if (!e) { S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; return null; }
        CE.deathFx(S, e, a.u); S.dq.shift(); S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; CE.openDq(S); return null;
      }
      case 'espot': {
        if (a.a !== 'espot' || !pd.cands.includes(a.k)) return 'bad'; const c = pd.cont; S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; CE.resumeSpot(S, c, a.k, pd.who); return null;
      }
      case 'tk': {
        if (a.a !== 'tk' || !pd.decks.includes(a.deck) || !S.disc[a.deck].length) return 'bad'; S.players[pd.who].hand.push(S.disc[a.deck].pop()); S.tk.left--; S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; CE.tkRun(S, pd.who); return null;
      }
      case 'wpath': {
        if (a.a !== 'wpath' || !pd.cands.includes(a.k)) return 'bad'; S.wm.ch[pd.gid] = a.k; S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; CE.wildRun(S); return null;
      }
      case 'wind': {
        if (a.a !== 'wind' || !pd.cands.includes(a.u)) return 'bad'; S.wind.ch[pd.who] = a.u; S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; CE.windRun(S); return null;
      }
      case 'efocus': {
        if (a.a !== 'efocus' || !pd.opts.includes(a.p)) return 'bad'; S.aw.focus = a.p; S.aw.leader = pd.who; S.pend = null;
        CE.log(S, S.players[pd.who].name + ' (más puntos de muerte) dirige al Emperador contra ' + S.players[a.p].name + '.');
        CE.emperorAct(S); CE.checkWin(S); if (S.over) return null; CE.checkTrack(S, true); if (S.over) return null;
        S.turn = S.aw.nextTurn != null ? S.aw.nextTurn : S.turn; S.aw.nextTurn = null; CE.startTurn(S); return null;
      }
      case 'defbomb': {
        if (a.a !== 'defbomb') return 'bad'; if (pd.kind === 'thr') return CE.thrResume(S, pd, a); const g = S.groups[pd.tgtId]; S.pend = null;
        if (a.ab) {   // the engaged defender uses his Necromancer's "Once per Game" power before the fight
          const ok = (pd.abs || []).some(x => x.ab === a.ab && (a.ab !== 'ice' || x.t === a.t)); if (!ok) return (S.pend = pd, 'bad');
          const r = CE.doAbility(S, pd.who, a); if (r) return (S.pend = pd, r);
          const atk = pd.atkIds.filter(i => S.groups[i] && S.groups[i].owner === pd.p); const tgt = S.groups[pd.tgtId];
          const still = tgt && atk.length && tgt.owner === pd.who && (pd.kind === 'ranged' ? CE.dist(S.groups[atk[0]].pos, tgt.pos) <= 8 : atk.every(i => CE.isAdj(S.groups[i].pos, tgt.pos) || i === atk[0] && CE.isAdj(S.groups[i].pos, tgt.pos)));
          if (!still) { CE.log(S, 'El ataque se desvanece.'); return null; }
          const bm2 = pd.kind === 'combat' ? CE.defBombs(S, tgt) : []; const abs2 = CE.defAbilities(S, pd.who, atk, tgt);
          if (bm2.length || abs2.length) { S.pend = { t: 'defbomb', who: pd.who, p: pd.p, atkIds: atk, tgtId: pd.tgtId, kind: pd.kind, bombs: bm2, abs: abs2 }; return null; }
          CE.launchRest(S, pd.p, atk, pd.tgtId, pd.kind); return null;
        }
        if (a.u != null) { if (!pd.bombs.includes(a.u) || !g) return (S.pend = pd, 'bad'); CE.log(S, P.name + ' detona ' + CE.def(S, a.u).name + ' al ser atacado.', { shade: [g.pos] }); CE.detonate(S, pd.who, g, a.u); }
        CE.launchRest(S, pd.p, pd.atkIds, pd.tgtId, pd.kind); return null;
      }
      case 'keep': {
        const u = pd.u, d = CE.def(S, u);
        if (a.a === 'keep') { P.hand.push(u); CE.log(S, P.name + ' conserva la carta robada de ' + CE.DECKNAME[pd.deck] + '.'); S.pend = null; S.ph = 'sq'; return null; }
        if (a.a === 'disc') { const opts = CE.cardRes(S, u); const i = a.res; if (!opts.includes(i)) return 'bad'; const N = nGroup(S, p); N.res[i] += d.cost[i]; CE.discardConj(S, u); CE.log(S, P.name + ' descarta ' + d.name + ' y toma ' + d.cost[i] + ' ' + ['Metal', 'Gore', 'Llama de Sombra'][i] + '.'); S.pend = null; S.ph = 'sq'; return null; }
        return 'bad';
      }
      case 'attr': {
        if (a.a !== 'attr' || !pd.opts.includes(a.i)) return 'bad'; S.pend = null; CE.fightStep(S, a.i); return null;
      }
      case 'place': {
        if (a.a !== 'place') return 'bad'; if (!pd.opts[a.idx]) return 'bad'; const opt = pd.opts[a.idx];
        if (pd.mode === 'collapse' && !pd.events && !a.thrDone) { const sg = S.groups[pd.g]; const r = sg ? CE.threatGate(S, p, a, 'collapse', sg, opt.cells) : null; if (r === 'pend') return null; if (r === 'fizzle') { CE.log(S, 'El derrumbe se desvanece.'); S.pend = null; S.ph = S.pendFrom || 'sq'; S.pendFrom = null; return null; } }
        const ok = CE.confirmPlacement(S, a.idx); if (!ok) return 'bad'; CE.afterPlace && pd.events && CE.afterPlace(S, pd, opt);
        return null;
      }
    }
    return 'pending';
  }
  if (S.ph !== 'sq' && S.ph !== 'adj') return 'phase';
  const adjOnly = S.ph === 'adj';
  const G = (id) => { const g = S.groups[id]; return g && g.owner === p ? g : null; };
  switch (a.a) {
    case 'end': {
      if (adjOnly) return 'phase';
      if (CE.mustFight(S, p)) return 'must';
      S.ph = 'ev'; P.t.ended = true; CE.log(S, P.name + ' termina su turno.'); return null;
    }
    case 'attack': { // kind combat|ranged|subdue ; atk [gid]
      const kind = a.kind || 'combat'; const tg = S.groups[a.tgt]; if (!tg || !a.atk || !a.atk.length) return 'bad';
      const atk = a.atk.map(G); if (atk.some(x => !x)) return 'bad';
      if (atk.some(x => !CE.canAct(S, x) || x.trapped)) return 'noact';
      if (S.ph !== 'adj' && !CE.attackOK(S, a.atk, tg, kind)) return 'immune';   // forced phase-1 fights are never blocked
      if (tg.owner === p || tg.inert || tg.beast === 'goat') return 'bad';
      const rsub = kind === 'subdue' && !CE.isAdj(atk[0].pos, tg.pos) && atk.length === 1;
      if (kind !== 'ranged' && !rsub) { if (!CE.isAdj(atk[0].pos, tg.pos)) return 'range'; if (!atk.every(x => CE.isAdj(x.pos, tg.pos))) return 'range'; }
      else if (kind === 'ranged' || rsub) { if (!CE.rangedInfo(S, atk[0], tg.pos) || !CE.hasLOS(S, atk[0].pos, tg.pos, atk[0])) return 'range'; }
      if (kind === 'subdue' && tg.owner >= 0) return 'bad';
      if (adjOnly && !atk.some(x => CE.adjHostiles(S, x).includes(tg))) return 'phase';
      atk.forEach(x => { x.dig = null; });
      if (kind === 'subdue' && tg.owner < 0 && atk.some(x => CE.creatures(S, x).some(u => /^sewer ogre/i.test(CE.def(S, u).name)))) {   // Sewer Ogre: D4 before a Subdue, a 4 means it subdues automatically
        const r4 = CE.d(S, 4); CE.log(S, 'Sewer Ogre tira D4 antes de someter: ' + r4 + '.'); if (r4 === 4) { atk.forEach(x => x.dig = null); CE.captureWild(S, atk[0], tg, 'subdue'); atk.forEach(x => { if (S.groups[x.id]) CE.markActed(S, x); }); return null; } }
      CE.launch(S, p, a.atk, a.tgt, kind); return null;
    }
    case 'crystal': { const g = G(a.g); if (!g || !CE.crystalTargets(S, p).includes(g)) return 'bad'; const fs = CE.crystalFoes(S, p, g); const e = a.e != null ? a.e : fs[0]; if (!fs.includes(e)) return 'bad'; CE.launchCrystal(S, p, g.id, e); return null; }
    case 'hire': {
      const g = G(a.g); let w = S.groups[a.tgt]; if (!g || !w || w.owner >= 0 || !CE.canAct(S, g) || g.trapped || !CE.isAdj(g.pos, w.pos)) return 'bad';
      if (a.u != null) { const sp = CE.splitHire(S, g, w, a.u); if (!sp) return 'bad'; w = sp; }
      else if (!CE.canHire(S, g, w)) return 'bad';
      CE.payFrom(S, g, CE.hireCost(S, w)); const ng = CE.captureWild(S, g, w, 'hire'); CE.markActed(S, g); return null;
    }
    case 'kneel': {
      const N = nGroup(S, p), gt = S.groups[S.aw.g]; if (S.aw.k !== 'goat' || S.aw.st !== 'revealed' || !N || !gt || !CE.isAdj(N.pos, gt.pos) || P.ke < 9) return 'bad';
      S.over = { winner: p, why: 'goatblessing' }; CE.log(S, P.name + ' se arrodilla ante el Cabrón y gana su bendición.'); return null;
    }
    case 'goatfight': {
      const N = nGroup(S, p), gt = S.groups[S.aw.g]; if (S.aw.k !== 'goat' || S.aw.st !== 'awake' || !N || !gt || !CE.isAdj(N.pos, gt.pos)) return 'bad';
      CE.creatures(S, N).filter(u => CE.def(S, u).kind !== 'necro').forEach(u => { N.cards = N.cards.filter(x => x !== u); S.cards[u].gone = 1; });
      const nec = N.cards.filter(u => CE.def(S, u).kind === 'necro'); const att = CE.mkSide(S, [N], 'att', { only: nec }); att.its = [];
      const def = CE.mkSide(S, [gt], 'def'); CE.log(S, P.name + ' se enfrenta al Cabrón.'); S.pendFrom = null;
      CE.startFight(S, { att, def, kind: 'combat', actor: p }); return null;
    }
    case 'bathe': {
      const N = nGroup(S, p), st = S.groups[S.aw.g]; if (S.aw.k !== 'statue' || S.aw.st !== 'revealed' || !N || !st || !CE.isAdj(N.pos, st.pos) || P.ke + P.kw < 6) return 'bad';
      const dv = CE.DIRS[a.dir]; if (!dv) return 'bad'; let cur = st.pos, tg = null;
      for (let i = 0; i < 8 && !tg; i++) { cur = CE.add(cur, dv); const h = S.map.h[cur]; if (!h || !h.o) break; tg = CE.groupsAt(S, cur).find(x => !x.beast); }
      let need = 6; const fromKe = Math.min(P.ke, need); P.ke -= fromKe; need -= fromKe; P.kw -= need;
      CE.log(S, P.name + ' baña a la Estatua con sus muertos: los ojos brillan.', { shade: [st.pos] });
      if (!tg) { CE.log(S, 'La mirada de la Estatua no alcanza a nadie.'); return null; }
      const att = CE.mkSide(S, [st], 'att'); const def = CE.mkSide(S, [tg], 'def'); S.pendFrom = null;
      CE.startFight(S, { att, def, kind: 'ranged', actor: -1, ranged: true, rangedBegin: 5 }); return null;
    }
  }
  if (adjOnly) return 'phase';
  if (S.ph === 'sq' && /^(move|step|dig|hire|attack)$/.test(a.a)) {   // Hell Swine: roll D4 before acting; a 4 = too drunk to move or act this turn
    for (const id of (a.a === 'attack' ? (a.atk || []) : [a.g])) { const g0 = S.groups[id]; const sw = g0 && g0.cards.find(u => /^hell swine/i.test(CE.def(S, u).name)); if (!sw) continue;
      const c0 = S.cards[sw]; if (c0.rollT !== S.turnNo) { c0.rollT = S.turnNo; const r = CE.d(S, 4); CE.log(S, 'Hell Swine tira D4: ' + r + (r === 4 ? ' — demasiado borracho para actuar este turno.' : '.')); if (r === 4) c0.drunkT = S.turnNo; }
      if (c0.drunkT === S.turnNo) return 'drunk'; } }
  switch (a.a) {
    case 'move': {
      const g = G(a.g); if (!g) return 'bad'; if (g.trapped) return 'trapped';
      if (g.slot === 'N' && CE.necroMoveLocked(S, p)) return 'invokedMoved';
      const wasN = g.slot === 'N' && a.cards == null; const before = g.pos;
      if (g.slot === 'N' && P.t.med) return 'meditating';
      if (g.slot !== 'N' && g.dig && a.cards == null) g.dig = null;
      const wasInv = g.slot !== 'N' && P.t.inv.includes(g.id);
      const r = CE.doMove(S, g.id, a.cards, a.res, a.to); if (!r.ok) return r.err;
      const mg = S.groups[r.gid];
      if (g.dig && (!S.groups[g.id] || g.pos !== before || CE.digSpeed(S, g, false) <= 0)) g.dig = null;   // the dig continues if at least one digger stays
      if (wasInv) P.t.invMoved = true;
      if (mg && mg.cards.some(u => CE.def(S, u).kind === 'necro') && mg.slot === 'N') lockInvoked(S, p);
      else if (S.groups[g.id] && g.slot === 'N' && g.pos !== before) lockInvoked(S, p);
      if (mg && S.aw.k === 'pit' && S.aw.st === 'awake' && S.aw.go && mg.pos === S.map.pit && mg.cards.some(u => CE.def(S, u).kind === 'necro')) { S.over = { winner: p, why: 'pit' }; CE.log(S, P.name + ' salta al Foso de la Sombra Infinita y se vuelve un dios.'); }
      return null;
    }
    case 'step': { const g = G(a.g); if (!g || !g.canStep || !g.canStep.includes(a.to)) return 'bad'; if (CE.groupsAt(S, a.to).length) return 'occ'; const f = g.pos; g.pos = a.to; g.canStep = null; CE.pickupAt(S, g, a.to); CE.ev(S, { t: 'move', g: g.id, from: f, to: a.to, path: [f, a.to], p }); return null; }
    case 'invoke': return CE.invoke(S, p, a.u, a.dest);
    case 'secondary': {
      const N = nGroup(S, p); if (!N || P.t.nm || P.t.med || P.t.invoked) return 'bad'; if (CE.creatures(S, N).some(u => S.cards[u].mu > 0 && S.cards[u].mu < 99)) return 'bad';
      if (!DECKS.includes(a.deck)) return 'bad'; let guard = 0, u;
      do { u = CE.drawConj(S, a.deck); if (u == null) break; if (CE.def(S, u).kind === 'event') { P.evq.push({ type: 'c', u }); u = null; } } while (u == null && guard++ < 100);
      if (u == null) return 'empty'; P.hand.push(u); P.t.med = true; CE.endMove(S, N); CE.log(S, P.name + ' medita: Conjuración secundaria (' + CE.DECKNAME[a.deck] + ').'); return null;
    }
    case 'dig': {
      const g = G(a.g); if (!g || !CE.canAct(S, g)) return 'noact'; const sp = CE.digSpeed(S, g, true); if (sp <= 0) return 'nodig';
      if (a.mode === 'clear') { const h = S.map.h[a.to]; if (g.dig || !h || !h.carcass || !CE.isAdj(g.pos, a.to) || (g.slot === 'N' && P.t.med)) return 'bad'; if (g.slot === 'N') lockInvoked(S, p);
        delete h.carcass; g.res[1] += 4; CE.markActed(S, g); CE.log(S, P.name + ' excava el cadáver del Bloated Worm: despeja el túnel y gana 4 Gore.', { shade: [a.to] }); CE.ev(S, { t: 'collapse', cells: [a.to] }); return null; }
      if (g.dig) { if (g.dig.mode !== a.mode) return 'bad'; CE.digContinue(S, g); return null; }
      if (!CE.canDigAt(S, g, a.mode)) return 'nodig'; if (g.slot === 'N' && P.t.med) return 'bad';
      if (g.slot === 'N') lockInvoked(S, p);
      CE.beginDig(S, g, a.mode); return null;
    }
    case 'digx': { const g = G(a.g); if (!g || !g.dig) return 'bad'; g.dig = null; return null; }
    case 'pass': { const f = G(a.from), t = G(a.to); if (!f || !t || f.trapped || t.trapped || !CE.isAdj(f.pos, t.pos) || !a.r) return 'bad'; for (let i = 0; i < 3; i++) if (a.r[i] < 0 || a.r[i] > f.res[i]) return 'bad'; for (let i = 0; i < 3; i++) { f.res[i] -= a.r[i]; t.res[i] += a.r[i]; } return null; }
    case 'giveItem': { const f = G(a.from), t = G(a.to); if (!f || !t || f.trapped || t.trapped || CE.isCreature(S, a.u) || !f.cards.includes(a.u) || !CE.isAdj(f.pos, t.pos) || !CE.canTake(S, t, a.u)) return 'bad'; f.cards.splice(f.cards.indexOf(a.u), 1); t.cards.push(a.u); return null; }
    case 'cast': { const g = G(a.g); if (S.ph !== 'sq' || !g || g.owner !== p || !g.cards.includes(a.u)) return 'bad'; const d = CE.def(S, a.u); if (!a.thrDone && /^(freeze|banishment|curse of ancient|corrosive spray|sap strength|black death|mind control|override lord|peon mind|chain lightning)/i.test(d.name)) { const r = CE.threatGate(S, p, a, 'spell', g, null); if (r === 'pend') return null; if (r === 'fizzle') { CE.log(S, 'El hechizo se desvanece.'); return null; } } if (d.kind !== 'spell' || !/^(demonic duplication|freeze|banishment|curse of ancient|corrosive spray|demon follower|collapse|chaotic collapse|controlled collapse|enhanced expedition|insidious excavation|sap strength|black death|mind control|override lord|peon mind|chain lightning)/i.test(d.name)) return 'bad';
      if (/^peon mind/i.test(d.name)) {
        const free = CE.freeSlots(S, p); const cand = []; Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.pos && !o.prot && (!CE.lich(S, o) || a.tg === o.id) && dist(o.pos, g.pos) <= 5).forEach(o => CE.creatures(S, o).forEach(c => { if (CE.def(S, c).kind === 'creature' && CE.def(S, c).size === 'S') cand.push([o, c]); }));
        if (a.tg != null) { const lg = S.groups[a.tg]; if (!lg || !CE.lich(S, lg) || !cand.some(x => x[0] === lg) || lg.owner === p) return 'bad'; }
        if (a.tg != null) {   // Lich Knight reflects the spell: the casting squad's small creatures fall under the Lich's player until the end of the turn
          const lg = S.groups[a.tg], L = lg.owner; const mine = CE.creatures(S, g).filter(c => CE.def(S, c).kind === 'creature' && CE.def(S, c).size === 'S'); let taken = 0;
          g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u);
          for (const c of mine) { const sl = CE.freeSlots(S, L); if (!sl.length || CE.creatures(S, g).length <= 1 && !CE.hasNecro(S, g)) break; g.cards.splice(g.cards.indexOf(c), 1); const nid = CE.newGroup(S, { owner: L, slot: sl[0], pos: g.pos, cards: [c], res: [0, 0, 0] }); S.groups[nid].mc = { o: p, slot: null, left: 0, eot: true, refl: true, home: g.id }; taken++; }
          CE.log(S, 'El Lich Knight refleja Peon Mind Control: ' + taken + ' criatura(s) pequeña(s) de ' + P.name + ' cambian de bando hasta el fin del turno.', { shade: [g.pos] }); return null; }
        if (!cand.length || !free.length) return 'bad'; let used = 0, taken = 0;
        for (const [o, c] of cand) { if (!S.groups[o.id] || !o.cards.includes(c)) continue; const sl = CE.freeSlots(S, p); if (!sl.length) break;
          o.cards.splice(o.cards.indexOf(c), 1); const nid = CE.newGroup(S, { owner: p, slot: sl[0], pos: o.pos, cards: [c], res: [0, 0, 0] }); S.groups[nid].mc = { o: o.owner, slot: null, left: 0, eot: true, home: o.id }; taken++;
          if (!CE.creatures(S, o).length && !CE.hasNecro(S, o)) { o.cards.forEach(u => { if (!CE.isCreature(S, u)) CE.floorCard(S, o.pos, u); }); delete S.groups[o.id]; } }
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id];
        CE.log(S, P.name + ' lanza Peon Mind Control: controla ' + taken + ' criatura(s) pequeña(s) hasta el fin del turno.'); return null; }
      if (/^chain lightning/i.test(d.name)) {
        const open = k => S.map.h[k] && S.map.h[k].o; const score = k => { const gs = CE.groupsAt(S, k); return gs.reduce((t, o) => t + (o.owner === p ? -3 : (o.prot || o.inert || o.beast ? 0 : CE.lich(S, o) ? -3 : 1)), 0); };
        let best = null, bs = -99; const dfs = (path) => { if (path.length === 6) { const sc = path.reduce((t, k) => t + score(k), 0); if (sc > bs) { bs = sc; best = path.slice(); } return; }
          const from = path.length ? path[path.length - 1] : g.pos; CE.nb(from).forEach(k => { if (open(k) && !path.includes(k) && k !== g.pos) { path.push(k); dfs(path); path.pop(); } }); };
        if (Array.isArray(a.path)) {   // the caster chooses the 6 linked spaces: first adjacent to the caster, each next one adjacent to the previous
          const pa = a.path; if (pa.length !== 6 || new Set(pa).size !== 6 || pa.includes(g.pos) || !pa.every(k => typeof k === 'string' && open(k)) || !CE.isAdj(g.pos, pa[0]) || pa.some((k, i) => i && !CE.isAdj(pa[i - 1], k))) return 'bad'; best = pa.slice(); bs = 99;
        } else {
        dfs([]); }
        if (!best || bs < 1) return 'bad';
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id];
        CE.log(S, P.name + ' lanza Chain Lightning por 6 casillas encadenadas.', { shade: best });
        const hit = []; best.forEach(k => CE.groupsAt(S, k).forEach(o => { if (o.owner !== p && !o.prot && !o.inert && !o.beast) hit.push(o.id); }));
        for (const id of hit) { let o = S.groups[id]; if (!o || !CE.creatures(S, o).length) continue; if (S.over) break;
          if (CE.lich(S, o)) { CE.log(S, 'El Lich Knight refleja Chain Lightning contra la escuadra que lo lanzó.', { shade: [g.pos] }); o = S.groups[g.id]; if (!o || !CE.creatures(S, o).length) continue; }
          const att = { groups: [], cr: [], its: [], role: 'att', owner: p, res: [0, 0, 0], fixed: [9, 17, 11, 2, 3, 9], tmp: {}, spent: 0, autoWin: null, sabre: 0, burn: 0, imm: false };
          CE.startFight(S, { att, def: CE.mkSide(S, [o], 'def'), kind: 'ranged', actor: p, ranged: true, rangedBegin: null, defRanged: false, auto: true }); }
        return null; }
      if (/^mind control/i.test(d.name)) {
        const n = CE.d(S, 4); const tg = Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.pos && o.slot !== 'N' && !o.cards.some(c => CE.def(S, c).kind === 'necro') && !o.prot && !CE.shielded(S, o) && (!CE.lich(S, o) || a.tg === o.id) && CE.creatures(S, o).length && dist(o.pos, g.pos) <= n);
        if (a.tg != null) { const lg = S.groups[a.tg]; if (!lg || !CE.lich(S, lg) || !tg.includes(lg)) return 'bad';
          const L = lg.owner, dur = CE.d(S, 4); g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u);
          if (CE.hasNecro(S, g) || CE.shielded(S, g) || !CE.freeSlots(S, L).length) { CE.log(S, 'El Lich Knight refleja Mind Control, pero la escuadra de ' + P.name + ' no puede ser controlada.'); return null; }
          g.mc = { o: p, slot: g.slot, left: dur - 1 }; g.owner = L; g.slot = CE.freeSlots(S, L)[0]; CE.markActed(S, g); g.dig = null;
          CE.log(S, 'El Lich Knight refleja Mind Control: la escuadra de ' + P.name + ' queda bajo control de ' + S.players[L].name + ' durante ' + dur + ' turno(s).', { shade: [g.pos] }); return null; }
        if (!tg.length || !CE.freeSlots(S, p).length) return 'bad'; const val = o => CE.creatures(S, o).reduce((t, c) => t + (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0), 0); tg.sort((x, y) => val(y) - val(x)); const o = tg[0];
        const dur = CE.d(S, 4); o.mc = { o: o.owner, slot: o.slot, left: dur - 1 }; o.owner = p; o.slot = CE.freeSlots(S, p)[0]; CE.markActed(S, o); o.dig = null;
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id];
        CE.log(S, P.name + ' lanza Mind Control: toma una escuadra enemiga durante ' + dur + ' turno(s).', { shade: [o.pos] }); return null; }
      if (/^override lord/i.test(d.name)) {
        const mine = CE.creatures(S, g).filter(c => CE.def(S, c).kind === 'creature'); const tg = []; Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.pos && !o.prot && (!CE.lich(S, o) || a.tg === o.id) && dist(o.pos, g.pos) <= 5).forEach(o => CE.creatures(S, o).forEach(c => { if (CE.def(S, c).kind === 'creature') tg.push([o, c]); }));
        if (a.tg != null) { const lg = S.groups[a.tg]; if (!lg || !CE.lich(S, lg) || !tg.some(x => x[0] === lg) || !mine.length) return 'bad';
          const L = lg.owner, cst = c => (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0); mine.sort((x, y) => cst(x) - cst(y)); const lost = mine[0]; const rest = mine.slice(1).sort((x, y) => cst(y) - cst(x));
          g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); g.cards.splice(g.cards.indexOf(lost), 1);
          const wid = CE.newGroup(S, { owner: -1, pos: g.pos, cards: [lost], wm: true }); CE.stepToward(S, S.groups[wid], g.pos, Math.max(1, CE.moveRate(S, lost)), { away: true }); CE.unstack(S, S.groups[wid]);
          let msg = ''; if (rest.length && CE.freeSlots(S, L).length) { const tc = rest[0]; g.cards.splice(g.cards.indexOf(tc), 1); const nid = CE.newGroup(S, { owner: L, slot: CE.freeSlots(S, L)[0], pos: g.pos, cards: [tc], res: [0, 0, 0] }); CE.markActed(S, S.groups[nid]); msg = ' y ' + S.players[L].name + ' se apodera de ' + CE.def(S, tc).name; }
          if (!CE.creatures(S, g).length && !CE.hasNecro(S, g)) { g.cards.forEach(u => { if (!CE.isCreature(S, u)) CE.floorCard(S, g.pos, u); }); delete S.groups[g.id]; }
          CE.log(S, 'El Lich Knight refleja Override Lord Control: ' + P.name + ' abandona a ' + CE.def(S, lost).name + msg + '.', { shade: [lg.pos] }); return null; }
        if (!mine.length || !tg.length || !CE.freeSlots(S, p).length) return 'bad'; const cost = c => (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0);
        mine.sort((x, y) => cost(x) - cost(y)); tg.sort((x, y) => cost(y[1]) - cost(x[1])); const lost = mine[0], [og, tc] = tg[0];
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); g.cards.splice(g.cards.indexOf(lost), 1);
        const wid = CE.newGroup(S, { owner: -1, pos: g.pos, cards: [lost], wm: true }); CE.stepToward(S, S.groups[wid], g.pos, Math.max(1, CE.moveRate(S, lost)), { away: true }); CE.unstack(S, S.groups[wid]);
        og.cards.splice(og.cards.indexOf(tc), 1); const nid = CE.newGroup(S, { owner: p, slot: CE.freeSlots(S, p)[0], pos: og.pos, cards: [tc], res: [0, 0, 0] }); CE.markActed(S, S.groups[nid]);
        if (!CE.creatures(S, og).length && !CE.hasNecro(S, og)) { og.cards.forEach(u => { if (!CE.isCreature(S, u)) CE.floorCard(S, og.pos, u); }); delete S.groups[og.id]; }
        if (!g.cards.length) delete S.groups[g.id];
        CE.log(S, P.name + ' lanza Override Lord Control: abandona a ' + CE.def(S, lost).name + ' y se apodera de ' + CE.def(S, tc).name + '.', { shade: [S.groups[nid].pos] }); return null; }
      if (/^(sap strength|black death)/i.test(d.name)) {
        const tg = [], own = new Map(); Object.values(S.groups).filter(o => o.owner !== p && o.pos && dist(o.pos, g.pos) <= 3 && !o.prot && !CE.shielded(S, o)).forEach(o => CE.creatures(S, o).forEach(c => { if (CE.def(S, c).kind !== 'protector') { tg.push(c); own.set(c, o); } }));
        if (!tg.length) return 'bad'; const val = c => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, c, i), 0); tg.sort((x, y) => val(y) - val(x)); let t = tg[0]; const n = CE.d(S, 4);
        if (CE.lich(S, own.get(t))) { const back = CE.creatures(S, g).filter(c => CE.def(S, c).kind !== 'protector').sort((x, y) => val(y) - val(x))[0]; CE.log(S, 'El Lich Knight refleja ' + d.name + ' contra la escuadra que lo lanzó.'); t = back != null ? back : t; }
        if (/^sap/i.test(d.name)) S.cards[t].sap = n; else S.cards[t].bd = n;
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id];
        CE.log(S, P.name + ' lanza ' + d.name + ' sobre ' + CE.def(S, t).name + ' (' + n + ' rondas).'); return null; }
      if (/collapse|expedition|insidious/i.test(d.name)) {
        const opn = [].concat(Object.keys(S.map.h)).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit); let ok;
        if (/expedition|insidious/i.test(d.name)) ok = CE.spellTile(S, p, g, 'excavate', [g.pos]);
        else if (/controlled/i.test(d.name)) ok = CE.spellTile(S, p, g, 'collapse', opn, o => o.cells.some(k => S.map.h[k] && S.map.h[k].o && (S.map.h[k].tt === 'tunnel' || S.map.h[k].tt === 'throneroom')));
        else { const n = /chaotic/i.test(d.name) ? CE.d(S, 12) : CE.d(S, 12); const c = opn.filter(k => dist(k, g.pos) <= n); ok = CE.spellTile(S, p, g, 'collapse', c.filter(k => dist(k, g.pos) === n).concat(c)); }
        if (!ok) return 'bad';
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id]; CE.log(S, P.name + ' lanza ' + d.name + '.'); return null; }
      if (/^(curse of ancient|corrosive spray|demon follower)/i.test(d.name)) {
        const addPm = (c, i, v) => { const cc = S.cards[c]; cc.pm = cc.pm || [0, 0, 0, 0, 0, 0]; cc.pm[i] += v; };
        const mine = Object.values(S.groups).filter(o => o.owner === p && o.pos && dist(o.pos, g.pos) <= (/^curse/i.test(d.name) ? 1 : 3));
        if (/^corrosive/i.test(d.name)) { const near = Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.pos && dist(o.pos, g.pos) <= 3 && CE.creatures(S, o).length && !CE.shielded(S, o));
          if (!near.length) return 'bad'; let o = near.sort((x, y) => CE.creatures(S, y).length - CE.creatures(S, x).length)[0]; if (CE.lich(S, o)) { CE.log(S, 'El Lich Knight refleja Corrosive Spray contra la escuadra que lo lanzó.'); o = g; }
          CE.creatures(S, o).forEach(c => { addPm(c, 4, -10); addPm(c, 5, -10); addPm(c, 3, -5); }); CE.log(S, P.name + ' lanza Corrosive Spray sobre una escuadra enemiga (-10 armadura, -10 arma, -5 sed de sangre, permanente).', { shade: [o.pos] }); }
        else { const cs = [].concat(...mine.map(o => CE.creatures(S, o))).filter(c => CE.def(S, c).kind !== 'protector'); if (!cs.length) return 'bad';
          const val = c => CE.baseAttr(S, c, 0) + CE.baseAttr(S, c, 5); cs.sort((x, y) => val(y) - val(x)); const c = cs[0];
          if (/^curse/i.test(d.name)) addPm(c, 3, 6); else addPm(c, 0, 5);
          CE.log(S, P.name + ' lanza ' + d.name + ' sobre ' + CE.def(S, c).name + (/^curse/i.test(d.name) ? ' (+6 sed de sangre, permanente).' : ' (+5 fuerza, permanente).')); }
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id]; return null; }
      if (/^(freeze|banishment)/i.test(d.name)) { const near = Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.pos && dist(o.pos, g.pos) <= 3 && !CE.shielded(S, o));
        if (near.some(o => CE.lich(S, o))) CE.log(S, 'El Lich Knight refleja ' + d.name + ' contra la escuadra que lo lanzó.');
        if (/^freeze/i.test(d.name)) { if (!near.length) return 'bad'; near.forEach(o => CE.freezeGroup(S, CE.lich(S, o) ? g : o, 1)); CE.log(S, P.name + ' lanza Freeze: ' + near.length + ' escuadra(s) enemiga(s) congelada(s) un turno.', { shade: near.map(o => o.pos) }); }
        else { const tg = []; near.forEach(o => CE.creatures(S, o).forEach(c => { if (CE.def(S, c).deck === 's' && CE.def(S, c).kind === 'creature') tg.push([o, c]); })); if (!tg.length) return 'bad';
          const cost = c => (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0); tg.sort((x, y) => cost(y[1]) - cost(x[1])); let [o, c] = tg[0]; if (CE.lich(S, o)) { const mine = CE.creatures(S, g).filter(x => CE.def(S, x).deck === 's' && CE.def(S, x).kind === 'creature').sort((x, y) => cost(y) - cost(x))[0]; if (mine == null) { g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id]; return null; } o = g; c = mine; }
          o.cards.splice(o.cards.indexOf(c), 1); CE.discardConj(S, c); if (!CE.creatures(S, o).length) { CE.killGroup(S, o, null, { box: true }); } CE.log(S, P.name + ' lanza Banishment: ' + CE.def(S, c).name + ' es desterrado.', { shade: [o.pos] }); }
        g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id]; return null; }
      const cr = CE.creatures(S, g).filter(u => !S.cards[u].dup); if (!cr.length) return 'bad';
      const val = (u) => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, u, i), 0); cr.sort((x, y) => val(y) - val(x)); const t = cr[0]; S.cards[t].dup = 1;
      g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id];
      CE.log(S, P.name + ' lanza Demonic Duplication: ' + CE.def(S, t).name + ' duplica sus atributos hasta fin de turno.'); return null; }
    case 'use': if (a.u != null && CE.ACTUSE.test(CE.def(S, a.u).name)) { // Harbiter / Altar of Appeasement: give up the squad's action to produce resources
      const g = G(a.g); const un = CE.def(S, a.u).name;
      if (/^mind chanter/i.test(un)) {   // chant at an enemy squad within 2 spaces: the squad fights its own strength, and dies if it loses
        const cu = S.cards[a.u]; if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || cu.usedT === S.turnNo) return 'bad';
        const tg = Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.slot !== 'N' && o.pos && !o.prot && dist(o.pos, g.pos) <= 2 && CE.creatures(S, o).length && !CE.shielded(S, o)).sort((x, y) => CE.creatures(S, y).length - CE.creatures(S, x).length)[0]; if (!tg) return 'bad';
        cu.usedT = S.turnNo; const att = CE.mkSide(S, [tg], 'att'); att.its = []; const fx = [0, 1, 2, 3, 4, 5].map(i => CE.sideAttr(S, att, null, i, 'def')); const def = CE.mkSide(S, [], 'def', { fixed: fx }); const won = CE.autoFight(S, null, att, def);
        CE.log(S, P.name + ': el Mind Chanter canta y la escuadra enemiga ' + (won ? 'resiste.' : 'se destruye a sí misma.'), { shade: [tg.pos] }); if (!won && S.groups[tg.id]) CE.killGroup(S, tg, p, {}); return null; }
      if (/^centipede whip/i.test(un)) {   // Poison whip: -4 strength, permanent, to 1 enemy creature within 3 spaces (once per turn per whip)
        const cu = S.cards[a.u]; if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || cu.usedT === S.turnNo) return 'bad';
        const tg = []; Object.values(S.groups).filter(o => o.owner !== p && o.pos && !o.prot && !o.inert && dist(o.pos, g.pos) <= 3 && !CE.shielded(S, o)).forEach(o => CE.creatures(S, o).forEach(c => { if (['creature', 'necro'].includes(CE.def(S, c).kind)) tg.push([o, c]); }));
        if (!tg.length) return 'bad'; const sv = c => CE.baseAttr(S, c, 0) + ((S.cards[c].pm || [])[0] || 0); tg.sort((x, y) => sv(y[1]) - sv(x[1])); const [o, c] = tg[0];
        const cc = S.cards[c]; cc.pm = cc.pm || [0, 0, 0, 0, 0, 0]; cc.pm[0] -= 4; cu.usedT = S.turnNo;
        CE.log(S, P.name + ' fustiga con el Centipede Whip a ' + CE.def(S, c).name + ': -4 de fuerza (permanente).', { shade: [g.pos, o.pos] }); return null; }
      if (/^blood sloth/i.test(un)) {   // Blood Suck: attaches permanently to an adjacent Large creature (no combat needed): -3 to all its attributes and -1 Movement
        if (S.ph !== 'sq' || !g || g.owner !== p || !g.cards.includes(a.u)) return 'bad'; const val = c => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, c, i), 0);
        const tg = []; Object.values(S.groups).filter(o => o.owner !== p && o.pos && !o.beast && !o.inert && !o.prot && dist(o.pos, g.pos) <= 1 && !CE.shielded(S, o)).forEach(o => CE.creatures(S, o).forEach(c => { const dd = CE.def(S, c); if (dd.kind === 'creature' && dd.size === 'L') tg.push([o, c]); })); if (!tg.length) return 'bad';
        tg.sort((x, y) => val(y[1]) - val(x[1])); const [o, c] = tg[0]; const cc = S.cards[c]; cc.pm = cc.pm || [0, 0, 0, 0, 0, 0]; [0, 1, 2, 3, 4, 5].forEach(i => { cc.pm[i] -= 3; }); cc.mvm = (cc.mvm || 0) - 1;
        g.cards.splice(g.cards.indexOf(a.u), 1); S.cards[a.u].gone = 1; if (!g.cards.length) delete S.groups[g.id]; CE.log(S, P.name + ': el Blood Sloth se adhiere a ' + CE.def(S, c).name + ' para siempre (-3 a todo, -1 de movimiento).', { shade: [o.pos] }); return null; }
      if (/^putrid essence/i.test(un)) {   // permanently attaches to an adjacent creature (even Wandering): its attributes are added to that creature for the rest of the game
        if (S.ph !== 'sq' || !g || g.owner !== p || !g.cards.includes(a.u)) return 'bad'; const val = c => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, c, i), 0);
        const tg = []; Object.values(S.groups).filter(o => o.owner !== p && o.pos && !o.beast && !o.inert && dist(o.pos, g.pos) <= 1 && !CE.shielded(S, o)).forEach(o => CE.creatures(S, o).forEach(c => tg.push([o, c]))); if (!tg.length) return 'bad';
        tg.sort((x, y) => val(y[1]) - val(x[1])); const [o, c] = tg[0]; const cc = S.cards[c]; cc.pm = cc.pm || [0, 0, 0, 0, 0, 0]; [0, 1, 2, 3, 4, 5].forEach(i => { cc.pm[i] += CE.baseAttr(S, a.u, i); });
        g.cards.splice(g.cards.indexOf(a.u), 1); S.cards[a.u].gone = 1; CE.log(S, P.name + ': la Esencia Pútrida se adhiere a ' + CE.def(S, c).name + ' para siempre.', { shade: [o.pos] }); return null; }
      if (/^cave serpent/i.test(un)) {   // tail pulls 1 Medium or Small creature of a squad within 2 spaces to an open space adjacent to the serpent
        const cu = S.cards[a.u]; if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || cu.usedT === S.turnNo) return 'bad';
        const cost = c => (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0); const dests = nb(g.pos).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !CE.groupsAt(S, k).length); if (!dests.length) return 'bad';
        const tg = []; Object.values(S.groups).filter(o => o.owner !== p && o.pos && !o.beast && !o.inert && !o.prot && dist(o.pos, g.pos) <= 2 && !CE.shielded(S, o) && !CE.creatures(S, o).some(c => /^cavelings?$/i.test(CE.def(S, c).name))).forEach(o => CE.creatures(S, o).forEach(c => { const d = CE.def(S, c); if (/^[SM]$/.test(d.size) && d.kind !== 'necro' && (o.owner < 0 || CE.freeSlots(S, o.owner).length || CE.creatures(S, o).length === 1)) tg.push([o, c]); })); if (!tg.length) return 'bad';
        tg.sort((x, y) => cost(y[1]) - cost(x[1])); const [o, c] = tg[0]; const dest = dests[0]; cu.usedT = S.turnNo;
        if (CE.creatures(S, o).length === 1 && !CE.hasNecro(S, o)) o.pos = dest; else { o.cards.splice(o.cards.indexOf(c), 1); CE.newGroup(S, { owner: o.owner, slot: o.owner >= 0 ? CE.freeSlots(S, o.owner)[0] : null, pos: dest, cards: [c], res: [0, 0, 0], wm: o.owner < 0 }); }
        CE.log(S, P.name + ': la cola de la Serpiente de las Cuevas arrastra a ' + CE.def(S, c).name + '.', { shade: [dest] }); return null; }
      if (/^ogre lord/i.test(un)) {   // automatically subdues any Ogre-type wandering squad within 4 spaces
        const cu = S.cards[a.u]; if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || cu.usedT === S.turnNo || !CE.freeSlots(S, p).length) return 'bad';
        const w = Object.values(S.groups).filter(o => o.owner < 0 && o.pos && !o.prot && !o.beast && !o.inert && dist(o.pos, g.pos) <= 4 && CE.creatures(S, o).length && CE.creatures(S, o).every(c => /ogre/i.test(CE.def(S, c).name))).sort((x, y) => dist(x.pos, g.pos) - dist(y.pos, g.pos))[0]; if (!w) return 'bad';
        cu.usedT = S.turnNo; const ng = CE.captureWild(S, g, w, 'subdue'); if (ng) { CE.creatures(S, ng).forEach(c => { S.cards[c].ac = 0; S.cards[c].mu = 0; }); } CE.log(S, P.name + ': el Señor Ogro somete a un ogro automáticamente.'); return null; }
      if (/^idol of monster control/i.test(un)) {   // control a Wandering Monster squad for D4 turns; each additional use costs 3 Flame
        const cu = S.cards[a.u]; if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || cu.usedT === S.turnNo) return 'bad';
        const extra = (cu.uses || 0) > 0; const sl = CE.freeSlots(S, p); if (!sl.length) return 'bad'; if (extra && CE.poolRes(S, g).res[2] < 3) return 'bad';
        const w = Object.values(S.groups).filter(o => o.owner < 0 && o.pos && !o.prot && !o.beast && !o.inert && CE.creatures(S, o).length).sort((x, y) => dist(x.pos, g.pos) - dist(y.pos, g.pos))[0]; if (!w) return 'bad';
        if (extra) CE.payFrom(S, g, [0, 0, 3]); cu.uses = (cu.uses || 0) + 1; cu.usedT = S.turnNo; const dur = CE.d(S, 4);
        w.mc = { o: -1, slot: null, left: dur - 1 }; w.owner = p; w.slot = sl[0]; w.wm = false; CE.log(S, P.name + ' controla a monstruos errantes durante ' + dur + ' turno(s) con el Ídolo.', { shade: [w.pos] }); return null; }
      if (/^(brain sentry|insidious one|taker)/i.test(un)) {   // abilities usable once per turn, not an action
        const cu = S.cards[a.u]; if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || cu.usedT === S.turnNo) return 'bad';
        if (/^taker/i.test(un)) { const src = []; Object.values(S.groups).filter(o => o.owner !== p && o.pos && !o.prot && !o.beast && dist(o.pos, g.pos) <= 2).forEach(o => o.cards.forEach(c => { if (['item', 'trinket'].includes(CE.def(S, c).kind) && CE.canTake(S, g, c)) src.push([o, c]); }));
          if (!src.length) return 'bad'; const [o, c] = src[0]; o.cards.splice(o.cards.indexOf(c), 1); g.cards.push(c); cu.usedT = S.turnNo; if (!CE.creatures(S, o).length && !CE.hasNecro(S, o) && o.cards.length === 0) delete S.groups[o.id];
          CE.log(S, P.name + ': el Taker roba ' + CE.def(S, c).name + '.', { shade: [o.pos] }); return null; }
        const rad = /^brain/i.test(un) ? 2 : 3; const sl = CE.freeSlots(S, p); if (!sl.length) return 'bad'; const cost = c => (CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0);
        const tg = []; Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.pos && !o.prot && dist(o.pos, g.pos) <= rad).forEach(o => CE.creatures(S, o).forEach(c => { if (CE.def(S, c).kind === 'creature') tg.push([o, c]); }));
        if (!tg.length) return 'bad'; tg.sort((x, y) => cost(y[1]) - cost(x[1])); const [o, c] = tg[0]; o.cards.splice(o.cards.indexOf(c), 1);
        const nid = CE.newGroup(S, { owner: p, slot: sl[0], pos: o.pos, cards: [c], res: [0, 0, 0] }); S.groups[nid].mc = { o: o.owner, slot: null, left: 0, eot: true, home: o.id }; cu.usedT = S.turnNo;
        if (!CE.creatures(S, o).length && !CE.hasNecro(S, o)) { o.cards.forEach(x => { if (!CE.isCreature(S, x)) CE.floorCard(S, o.pos, x); }); delete S.groups[o.id]; }
        CE.log(S, P.name + ' toma el control de ' + CE.def(S, c).name + ' hasta el fin del turno.', { shade: [S.groups[nid].pos] }); return null; }
      if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u) || !CE.canAct(S, g)) return 'bad'; const alt = /^altar/i.test(CE.def(S, a.u).name);
      g.res[alt ? 2 : 1] += alt ? 2 : 1; CE.markActed(S, g); CE.log(S, P.name + ' sacrifica la acción de la escuadra ' + g.slot + ': ' + CE.def(S, a.u).name + ' produce ' + (alt ? '2 Llama.' : '1 Gore.'), { shade: [g.pos] }); return null; }
    { // explosive / killing items
      const g = G(a.g); if (S.ph !== 'sq' || !g || g.owner !== p || g.trapped || !g.cards.includes(a.u)) return 'bad'; const d = CE.def(S, a.u); if (d.kind !== 'item' || !CE.ITEMUSE.test(d.name)) return 'bad';
      const isSm = u => CE.def(S, u).size === 'S', notN = u => CE.def(S, u).kind !== 'necro';
      if (/^gas bomb/i.test(d.name)) { if (!CE.gasBomb(S, p, g)) return 'bad'; }
      else if (/^blinding prism/i.test(d.name)) { const cu = S.cards[a.u]; if (cu.usedT === S.turnNo || !CE.prism(S, p, g)) return 'bad'; cu.usedT = S.turnNo; return null; }
      else if (/^floating eye/i.test(d.name)) return 'bad';   // Moving Item: see eyeDeploy / eyeMove / eyeRecover
      else if (/^giant claw/i.test(d.name)) { if (!CE.creatures(S, g).length || g.claw) return 'bad'; const r = CE.d(S, 4); g.claw = { n: r }; CE.log(S, P.name + ' usa Giant Claw: D4 = ' + r + '. Todas las criaturas de la escuadra pueden excavar (+1 velocidad) durante ' + r + ' turno(s).', { shade: [g.pos] }); }
      else if (/^black iron sledge/i.test(d.name)) { if (g.sledge === S.turnNo || !CE.creatures(S, g).some(u => /^[ML]$/.test(CE.def(S, u).size))) return 'bad'; g.sledge = S.turnNo; g.sledgeCard = a.u; CE.log(S, P.name + ' empuña el Black Iron Sledge: la escuadra puede hacer una excavación o derrumbe instantáneo este turno.', { shade: [g.pos] }); return null; }
      else if (/^clambercleave/i.test(d.name)) { if (g.slot !== 'N' || !S.aw || S.aw.st !== 'hidden' || S.aw.pitOpen) return 'bad';
        const K = { pit: 'pit', bitch: 'bitch', statue: 'statue', emperor: 'emperor', goat: 'goat' }; const ks = Object.keys(K).filter(k => S.opts.adv || k !== 'goat'); const old = S.aw.k; S.aw.k = ks[CE.rnd(S, ks.length) - 1];
        CE.log(S, P.name + ' toca la Thrumsaw: se roba una nueva carta de Despertar del Mal y sustituye a la anterior' + (S.aw.k === old ? ' (sale la misma).' : '.')); }
      else if (/^disfigure/i.test(d.name)) CE.blast(S, p, g, 1, u => /^[ML]$/.test(CE.def(S, u).size) && notN(u), d.name);
      else if (/^shrapnel/i.test(d.name)) CE.blast(S, p, g, CE.d(S, 4), u => isSm(u) && notN(u), d.name);
      else if (/^astral/i.test(d.name)) CE.blast(S, p, g, 1, () => true, d.name);
      else { if (!/^[ML]$/.test(CE.creatures(S, g).map(u => CE.def(S, u).size).join('')) && !CE.creatures(S, g).some(u => /^[ML]$/.test(CE.def(S, u).size))) return 'bad'; const n = CE.blast(S, p, g, 1, u => isSm(u) && /^[bc]$/.test(CE.def(S, u).deck) && notN(u) && !g.cards.includes(u), d.name); if (!n) return 'bad'; return null; }
      if (S.groups[g.id] && g.cards.includes(a.u)) { g.cards.splice(g.cards.indexOf(a.u), 1); CE.discardConj(S, a.u); if (!g.cards.length) delete S.groups[g.id]; }
      return null; }
    case 'ability': { if ((S.ph !== 'sq' && S.ph !== 'adj') || S.pend || S.cmb) return 'bad'; return CE.doAbility(S, p, a); }   // not a squad action: it can be combined with the squad's own action (Rotten Magi may move and teleport in either order)
    case 'dropItem': { const g = G(a.g); if (!g || !g.cards.includes(a.u) || CE.isCreature(S, a.u)) return 'bad'; g.cards.splice(g.cards.indexOf(a.u), 1); CE.floorCard(S, g.pos, a.u); return null; }
    case 'pick': { const g = G(a.g); if (!g) return 'bad'; CE.pickupAt(S, g, g.pos); return null; }
    case 'sac': {
      const N = nGroup(S, p); if (!N || !S.opts.adv) return 'bad'; const g = Object.values(S.groups).find(x => x.owner === p && x.cards.includes(a.u)); if (!g) return 'bad';
      if (g.id !== N.id && !CE.isAdj(g.pos, N.pos)) return 'bad'; const d = CE.def(S, a.u); if (d.kind !== 'creature' || !d.cost || !(d.cost[0] + d.cost[1] + d.cost[2])) return 'bad';
      g.cards.splice(g.cards.indexOf(a.u), 1); for (let i = 0; i < 3; i++) N.res[i] += d.cost[i]; S.cards[a.u].gone = 1; if (!g.cards.length) delete S.groups[g.id]; CE.log(S, P.name + ' sacrifica a ' + d.name + '.'); return null;
    }
    case 'abandon': {
      const g = G(a.g); if (!g || !S.opts.adv || !g.cards.includes(a.u) || CE.def(S, a.u).kind === 'necro' || !CE.isCreature(S, a.u)) return 'bad';
      if (CE.def(S, a.u).kind === 'protector') return 'bad';   // a subdued Protector cannot be abandoned
      const rem = Math.max(1, CE.moveRate(S, a.u) - (S.cards[a.u].mu || 0)); const from = g.pos;
      g.cards.splice(g.cards.indexOf(a.u), 1); const wid = CE.newGroup(S, { owner: -1, pos: g.pos, cards: [a.u], wm: true }); if (!g.cards.length) delete S.groups[g.id];
      CE.stepToward(S, S.groups[wid], from, rem, { away: true }); CE.unstack(S, S.groups[wid]);   // it walks away from the squad with the movement it had left (at least one space)
      CE.log(S, P.name + ' abandona a ' + CE.def(S, a.u).name + '.', { shade: [from, S.groups[wid].pos] }); return null;
    }
    case 'discardRes': { // Advanced rule 1: discard a conjuration card from the hand for 1 resource (not an action; card goes to the box)
      const N = nGroup(S, p); if (!S.opts.adv || S.ph !== 'sq' || !N || !P.hand.includes(a.u)) return 'bad'; const d = CE.def(S, a.u); if (d.kind === 'event' || !'bcsa'.includes(d.deck || 'x')) return 'bad';
      const ri = d.deck === 'b' ? 0 : d.deck === 'c' ? 1 : d.deck === 's' ? 2 : a.res; if (![0, 1, 2].includes(ri)) return 'bad';
      P.hand.splice(P.hand.indexOf(a.u), 1); S.cards[a.u].gone = 1; N.res[ri]++; CE.log(S, P.name + ' descarta una carta de ' + (CE.DECKNAME ? CE.DECKNAME[d.deck] : d.deck) + ' y gana 1 ' + ['Metal', 'Gore', 'Llama de Sombra'][ri] + '.'); return null;
    }
  }
  return 'unknown';
};

/* ---------- legal action enumeration (for AI and UI helpers) ---------- */
CE.legal = function (S, opt) {
  opt = opt || {}; const out = []; if (S.over) return out;
  const pd = S.pend;
  if (pd) {
    const p = pd.who;
    if (pd.t === 'startRes') { for (let m = 0; m <= 3; m++) for (let g = 0; g + m <= 3; g++) out.push({ a: 'startRes', r: [m, g, 3 - m - g] }); }
    else if (pd.t === 'conj') { if (DECKS.every(d => !S.deck[d].length && !S.disc[d].length)) out.push({ a: 'skipConj' }); DECKS.forEach(d => { if (S.deck[d].length || S.disc[d].length) out.push({ a: 'draw', deck: d }); }); DECKS.forEach(d => { if (S.disc[d].length) out.push({ a: 'drawDisc', deck: d }); }); }
    else if (pd.t === 'keep') { out.push({ a: 'keep' }); CE.cardRes(S, pd.u).forEach(i => out.push({ a: 'disc', res: i })); }
    else if (pd.t === 'attr') pd.opts.forEach(i => out.push({ a: 'attr', i }));
    else if (pd.t === 'dpick') pd.cands.forEach(u => out.push({ a: 'dpick', u }));
    else if (pd.t === 'espot') pd.cands.forEach(k => out.push({ a: 'espot', k }));
    else if (pd.t === 'wpath') pd.cands.forEach(k => out.push({ a: 'wpath', k }));
    else if (pd.t === 'tk') pd.decks.forEach(d => out.push({ a: 'tk', deck: d }));
    else if (pd.t === 'wind') pd.cands.forEach(u => out.push({ a: 'wind', u }));
    else if (pd.t === 'efocus') pd.opts.forEach(q => out.push({ a: 'efocus', p: q }));
    else if (pd.t === 'defbomb') { out.push({ a: 'defbomb', u: null }); pd.bombs.forEach(u => out.push({ a: 'defbomb', u })); (pd.abs || []).forEach(x => { if (x.ab === 'tele') { const gN = Object.values(S.groups).find(g => g.owner === pd.who && g.slot === 'N'); CE.teleCells(S, pd.who, gN).forEach(k => out.push({ a: 'defbomb', ab: 'tele', k })); } else out.push(Object.assign({ a: 'defbomb' }, x)); }); }
    else if (pd.t === 'place') pd.opts.forEach((o, idx) => out.push({ a: 'place', idx }));
    return out;
  }
  const p = S.turn, P = S.players[p];
  if (S.ph === 'adj') {
    CE.abilityOpts(S, p).forEach(x => out.push(x));
    CE.adjTargets(S).forEach(t => { const tg = S.groups[t.tgt]; out.push({ a: 'attack', atk: [t.g], tgt: t.tgt, kind: 'combat' }); if (tg.owner < 0) { out.push({ a: 'attack', atk: [t.g], tgt: t.tgt, kind: 'subdue' }); const g = S.groups[t.g]; if (CE.canHire(S, g, tg)) out.push({ a: 'hire', g: t.g, tgt: t.tgt }); } });
    return out;
  }
  if (S.ph !== 'sq') return out;
  const N = nGroup(S, p);
  const grps = CE.playerGroups(S, p);
  // attacks
  grps.forEach(g => {
    if (!CE.canAct(S, g) || !g.pos) return;
    CE.adjHostiles(S, g).forEach(h => {
      const fl = grps.filter(o => o.id !== g.id && CE.canAct(S, o) && CE.isAdj(o.pos, h.pos));
      out.push({ a: 'attack', atk: [g.id], tgt: h.id, kind: 'combat' });
      if (fl.length) out.push({ a: 'attack', atk: [g.id].concat(fl.map(x => x.id)), tgt: h.id, kind: 'combat' });
      if (h.owner < 0) { out.push({ a: 'attack', atk: [g.id], tgt: h.id, kind: 'subdue' }); if (CE.canHire(S, g, h)) out.push({ a: 'hire', g: g.id, tgt: h.id }); if (S.opts.adv && !h.prot && CE.creatures(S, h).length > 1) CE.creatures(S, h).forEach(u => { if (CE.splitHire(S, g, h, u, true)) out.push({ a: 'hire', g: g.id, tgt: h.id, u }); }); }
    });
    // ranged
    Object.values(S.groups).forEach(h => { if (h.owner === p || !h.pos || dist(g.pos, h.pos) < 1 || dist(g.pos, h.pos) > 8) return; if (CE.isAdj(g.pos, h.pos)) return; if (CE.rangedInfo(S, g, h.pos) && CE.hasLOS(S, g.pos, h.pos, g)) { out.push({ a: 'attack', atk: [g.id], tgt: h.id, kind: 'ranged' }); if (h.owner < 0 && !h.prot && CE.freeSlots(S, p).length) out.push({ a: 'attack', atk: [g.id], tgt: h.id, kind: 'subdue' }); } });
  });
  CE.crystalTargets(S, p).forEach(g => CE.crystalFoes(S, p, g).forEach(e => out.push({ a: 'crystal', g: g.id, e })));
  CE.abilityOpts(S, p).forEach(x => out.push(x));
  if (N && S.aw.g && S.groups[S.aw.g]) { const gt = S.groups[S.aw.g]; if (CE.isAdj(N.pos, gt.pos)) {
    if (S.aw.k === 'goat' && S.aw.st === 'revealed' && P.ke >= 9 && !CE.onceThisTurn(S, p)) out.push({ a: 'kneel' });
    if (S.aw.k === 'goat' && S.aw.st === 'awake' && !CE.onceThisTurn(S, p)) out.push({ a: 'goatfight' });
    if (S.aw.k === 'statue' && S.aw.st === 'revealed' && P.ke + P.kw >= 6) for (let d = 0; d < 6; d++) out.push({ a: 'bathe', dir: d }); } }
  // digging
  grps.forEach(g => { if (!CE.canAct(S, g) || g.trapped) return; if (CE.digSpeed(S, g, true) <= 0) return; if (g.slot === 'N' && P.t.med) return;
    if (g.dig) out.push({ a: 'dig', g: g.id, mode: g.dig.mode });
    else { CE.nb(g.pos).filter(k => S.map.h[k] && S.map.h[k].carcass && CE.digSpeed(S, g, true) > 0).forEach(k => out.push({ a: 'dig', g: g.id, mode: 'clear', to: k })); }
    if (!g.dig) ['excavate', 'collapse'].forEach(m => { if (CE.canDigAt(S, g, m) && !(CE.adjHostiles(S, g).length)) out.push({ a: 'dig', g: g.id, mode: m }); }); });
  grps.forEach(g => { if (g.canStep) g.canStep.forEach(k => { if (!CE.groupsAt(S, k).length) out.push({ a: 'step', g: g.id, to: k }); }); });
  // moves
  grps.forEach(g => {
    if (g.trapped || !g.pos || (g.slot === 'N' && (P.t.med || P.t.invMoved))) return;
    const stops = [];
    const R = CE.reach(S, g, g.cards); R.forEach((v, k) => out.push({ a: 'move', g: g.id, to: k, c: v.c, merge: v.merge }));
    if (!opt.noSplit && CE.creatures(S, g).length > 1 && CE.freeSlots(S, p).length) CE.creatures(S, g).forEach(u => {
      if (g.slot === 'N' && CE.def(S, u).kind === 'necro') return; if (S.cards[u].ac) return;
      const R2 = CE.reach(S, g, [u]); R2.forEach((v, k) => out.push({ a: 'move', g: g.id, cards: [u], res: [0, 0, 0], to: k, c: v.c, merge: v.merge }));
    });
  });
  if (N && S.opts.adv) P.hand.forEach(u => { const d = CE.def(S, u); if (d.kind === 'event' || !'bcsa'.includes(d.deck || 'x')) return; if (d.deck === 'a') [0, 1, 2].forEach(r => out.push({ a: 'discardRes', u, res: r })); else out.push({ a: 'discardRes', u }); });
  // invoke
  if (N) P.hand.forEach(u => { const d = CE.def(S, u); if (!['creature', 'item', 'spell', 'trinket'].includes(d.kind)) return; CE.invokeDests(S, p, u).forEach(dest => out.push({ a: 'invoke', u, dest })); });
  if (N && !P.t.nm && !P.t.med && !CE.creatures(S, N).some(u => S.cards[u].mu > 0 && S.cards[u].mu < 99)) DECKS.forEach(d => out.push({ a: 'secondary', deck: d }));
  if (S.ph === 'adj' || !CE.mustFight(S, S.turn)) out.push({ a: 'end' });
  return S.ph === 'adj' ? out : out.filter(a => a.a !== 'attack' || !S.groups[a.tgt] || CE.attackOK(S, a.atk, S.groups[a.tgt], a.kind));
};
})(typeof window !== 'undefined' ? window : globalThis);

(function () {   // legal actions: a drunk Hell Swine squad cannot move or act
  const L0 = CE.legal;
  CE.legal = function (S, opt) { const out = L0(S, opt); if (S.pend || S.ph !== 'sq') return out;
    const drunk = id => { const g = S.groups[id]; return g && g.cards.some(u => /^hell swine/i.test(CE.def(S, u).name) && S.cards[u].drunkT === S.turnNo); };
    return out.filter(x => !(/^(move|step|dig|hire)$/.test(x.a) && drunk(x.g)) && !(x.a === 'attack' && (x.atk || []).some(drunk))); };
})();

/* ---------- Floating Eye: Moving Item (movement 3, passes through any squad, alone on a squad marker, cannot stack, sees the hand of a player whose Necromancer it is adjacent to, killed only by a bomb) ---------- */
(function () {
  const open = (S, k) => S.map.h[k] && S.map.h[k].o && !S.map.h[k].carcass;
  CE.eyeCells = function (S, from) {   // reachable in <= 3 steps (squads and other markers can be passed); must end on an empty space
    const seen = new Map([[from, 0]]), q = [from], out = [];
    while (q.length) { const k = q.shift(), c = seen.get(k); if (c >= 3) continue; CE.nb(k).forEach(n => { if (seen.has(n) || !open(S, n)) return; seen.set(n, c + 1); q.push(n); }); }
    seen.forEach((c, k) => { if (k !== from && !CE.groupsAt(S, k).length && !(S.eyes || []).some(e => e.pos === k) && !(S.map.h[k].pit)) out.push(k); });
    return out; };
  CE.eyePeek = function (S, e) {
    const rv = Object.values(S.groups).find(o => o.owner >= 0 && o.owner !== e.owner && o.slot === 'N' && o.pos && CE.isAdj(o.pos, e.pos) && CE.hasNecro(S, o));
    if (!rv) return false; S.know = S.know || {}; S.know[e.owner] = { of: rv.owner, hand: S.players[rv.owner].hand.slice(), tn: S.turnNo }; S.peekSeq = (S.peekSeq || 0) + 1; S.peek = { who: e.owner, of: rv.owner, hand: S.players[rv.owner].hand.slice() };
    CE.log(S, S.players[e.owner].name + ' ve con el Floating Eye la mano de ' + S.players[rv.owner].name + '.', { shade: [e.pos] }); return true; };
  CE.eyesBlast = function (S, pos, r) {   // a bomb is the only thing that can kill a Floating Eye
    if (!S.eyes || !S.eyes.length) return; const dead = S.eyes.filter(e => CE.dist(e.pos, pos) <= r);
    dead.forEach(e => { CE.log(S, 'Un Floating Eye de ' + S.players[e.owner].name + ' es destruido por la bomba.', { shade: [e.pos] }); CE.ev(S, { t: 'death', pos: e.pos }); S.cards[e.u].gone = 1; });
    S.eyes = S.eyes.filter(e => !dead.includes(e)); };
  const A0 = CE._apply;
  CE._apply = function (S, a) {
    if (!a || !/^eye(Deploy|Move|Recover)$/.test(a.a)) return A0.call(this, S, a);
    const p = S.turn; if (S.ph !== 'sq' || S.pend || S.cmb || !S.opts.adv && false) return 'bad';
    if (a.a === 'eyeDeploy') {
      const g = S.groups[a.g]; if (!g || g.owner !== p || !g.pos || !g.cards.includes(a.u) || !/^floating eye/i.test(CE.def(S, a.u).name)) return 'bad';
      const cu = S.cards[a.u]; if (cu.eyeT === S.turnNo) return 'bad'; const sl = CE.freeSlots(S, p)[0]; if (!sl) return 'bad';
      if (!CE.eyeCells(S, g.pos).includes(a.to)) return 'bad';
      g.cards.splice(g.cards.indexOf(a.u), 1); cu.eyeT = S.turnNo; S.eyes = S.eyes || []; S.eyes.push({ id: (S.eid = (S.eid || 0) + 1), owner: p, slot: sl, pos: a.to, u: a.u });
      CE.log(S, S.players[p].name + ' suelta un Floating Eye en una casilla de escuadra (' + sl + ').', { shade: [a.to] }); CE.eyePeek(S, S.eyes[S.eyes.length - 1]); return null; }
    const e = (S.eyes || []).find(x => x.id === a.e); if (!e || e.owner !== p || S.cards[e.u].eyeT === S.turnNo) return 'bad';
    if (a.a === 'eyeMove') { if (!CE.eyeCells(S, e.pos).includes(a.to)) return 'bad'; S.cards[e.u].eyeT = S.turnNo; const from = e.pos; e.pos = a.to;
      CE.log(S, S.players[p].name + ' mueve su Floating Eye.', { shade: [from, a.to] }); CE.eyePeek(S, e); return null; }
    const g = S.groups[a.g]; if (!g || g.owner !== p || !g.pos || CE.dist(g.pos, e.pos) > 1 || !CE.fits(S, g.cards.concat([e.u]))) return 'bad';
    S.cards[e.u].eyeT = S.turnNo; g.cards.push(e.u); S.eyes = S.eyes.filter(x => x !== e); CE.log(S, S.players[p].name + ' recoge su Floating Eye en la escuadra ' + g.slot + '.', { shade: [g.pos] }); return null;
  };
  const L1 = CE.legal;
  CE.legal = function (S, opt) { const out = L1(S, opt); if (S.over || S.pend || S.ph !== 'sq' || S.cmb || S.players[S.turn].ai) return out; const p = S.turn;
    CE.playerGroups(S, p).forEach(g => g.cards.forEach(u => { if (g.pos && /^floating eye/i.test(CE.def(S, u).name) && S.cards[u].eyeT !== S.turnNo && CE.freeSlots(S, p).length) CE.eyeCells(S, g.pos).forEach(to => out.push({ a: 'eyeDeploy', g: g.id, u, to })); }));
    (S.eyes || []).filter(e => e.owner === p && S.cards[e.u].eyeT !== S.turnNo).forEach(e => { CE.eyeCells(S, e.pos).forEach(to => out.push({ a: 'eyeMove', e: e.id, to })); CE.playerGroups(S, p).filter(g => g.pos && CE.dist(g.pos, e.pos) <= 1 && CE.fits(S, g.cards.concat([e.u]))).forEach(g => out.push({ a: 'eyeRecover', e: e.id, g: g.id })); });
    return out; };
  const T0 = CE.startTurn; CE.startTurn = function (S) { const r = T0.apply(this, arguments); (S.eyes || []).filter(e => e.owner === S.turn).forEach(e => CE.eyePeek(S, e)); return r; };
})();
/* Magnetic Rune Stone: one enemy squad within 5 spaces is moved up to 2 spaces to a destination of the owner's choice; first use per turn is free... each ADDITIONAL use (in the game) costs 3 Flame */
(function () {
  const dist = CE.dist;
  CE.magnetTargets = (S, g) => Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== g.owner && o.pos && !o.prot && !o.beast && !o.inert && !o.trapped && dist(o.pos, g.pos) <= 5 && !CE.shielded(S, o) && CE.creatures(S, o).length);
  CE.magnetDests = (S, tg) => Object.keys(S.map.h).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && k !== tg.pos && dist(k, tg.pos) <= 2 && !CE.groupsAt(S, k).length);
  const A1 = CE._apply;
  CE._apply = function (S, a) {
    if (!a || a.a !== 'magnet') return A1.call(this, S, a);
    const p = S.turn, P = S.players[p]; if (S.ph !== 'sq' || S.pend || S.cmb || S.over) return 'bad';
    const g = S.groups[a.g]; if (!g || g.owner !== p || !g.pos || g.trapped || !g.cards.includes(a.u) || !/^magnetic rune stone/i.test(CE.def(S, a.u).name)) return 'bad';
    const cu = S.cards[a.u]; if (cu.usedT === S.turnNo) return 'bad'; const tg = S.groups[a.tg]; if (!tg || !CE.magnetTargets(S, g).some(o => o.id === tg.id)) return 'bad'; if (!CE.magnetDests(S, tg).includes(a.to)) return 'bad';
    const extra = (cu.uses || 0) > 0; if (extra && CE.poolRes(S, g).res[2] < 3) return 'bad'; if (extra) CE.payFrom(S, g, [0, 0, 3]);
    cu.uses = (cu.uses || 0) + 1; cu.usedT = S.turnNo; const from = tg.pos; tg.pos = a.to; CE.ev(S, { t: 'move', g: tg.id, from, to: a.to, path: [from, a.to], p: tg.owner });
    CE.log(S, P.name + ' arrastra con la Magnetic Rune Stone la escuadra de ' + S.players[tg.owner].name + (extra ? ' (paga 3 Llama).' : '.'), { shade: [from, a.to] }); return null;
  };
})();

/* Iron Gate (Large item): placed on an adjacent open space, cannot be moved. Friendly squads pass through but may not stop on it; enemies cannot enter and must destroy it: sp 12, wp 12, ar 26, attacked with weapon. The gate cannot kill. */
(function () {
  const dist = CE.dist;
  CE.gateCells = (S, g) => g.pos ? CE.nb(g.pos).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && S.map.h[k].crystal == null && !CE.groupsAt(S, k).length && !(S.gates || []).some(x => x.pos === k) && !(S.eyes || []).some(e => e.pos === k)) : [];
  CE.gateTargets = (S, g) => (S.gates || []).filter(x => x.owner !== g.owner && g.pos && dist(x.pos, g.pos) === 1);
  const A2 = CE._apply;
  CE._apply = function (S, a) {
    if (!a || !/^gate(Place|Atk)$/.test(a.a)) return A2.call(this, S, a);
    const p = S.turn, P = S.players[p]; if (S.ph !== 'sq' || S.pend || S.cmb || S.over) return 'bad'; const g = S.groups[a.g]; if (!g || g.owner !== p || !g.pos || g.trapped) return 'bad';
    if (a.a === 'gatePlace') {
      if (!g.cards.includes(a.u) || !/^iron gate/i.test(CE.def(S, a.u).name) || !CE.gateCells(S, g).includes(a.to)) return 'bad';
      g.cards.splice(g.cards.indexOf(a.u), 1); S.gates = S.gates || []; S.gates.push({ id: (S.gid = (S.gid || 0) + 1), pos: a.to, owner: p, u: a.u }); S.cards[a.u].gone = 1;
      CE.log(S, P.name + ' coloca una Iron Gate.', { shade: [a.to] }); CE.ev(S, { t: 'gate', pos: a.to }); return null; }
    const gt = (S.gates || []).find(x => x.id === a.gt); if (!gt || !CE.gateTargets(S, g).includes(gt) || !CE.canAct(S, g)) return 'bad';
    const side = CE.mkSide(S, [g], 'att'); let w = 0, l = 0, guard = 0;
    while (w < 2 && l < 2 && guard++ < 12) { let ra = CE.d(S, 12), rd = CE.d(S, 12), t = 0; const ta = CE.sideAttr(S, side, null, 5, 'att'); while (ta + ra === 12 + rd && t++ < 20) { ra = CE.d(S, 12); rd = CE.d(S, 12); } if (ta + ra > 12 + rd) w++; else l++; }
    CE.markActed(S, g);
    if (w >= 2) { S.gates = S.gates.filter(x => x !== gt); CE.log(S, P.name + ' destruye la Iron Gate de ' + S.players[gt.owner].name + '.', { shade: [g.pos, gt.pos] }); CE.ev(S, { t: 'gate', pos: gt.pos, gone: 1 }); }
    else CE.log(S, P.name + ' no logra derribar la Iron Gate (la puerta no mata).', { shade: [g.pos, gt.pos] });
    return null;
  };
  const L2 = CE.legal;
  CE.legal = function (S, opt) { const out = L2(S, opt); if (S.over || S.pend || S.ph !== 'sq' || S.cmb || !S.gates || !S.gates.length) return out; const p = S.turn;
    CE.playerGroups(S, p).forEach(g => { if (g.pos && !g.trapped && CE.canAct(S, g)) CE.gateTargets(S, g).forEach(gt => out.push({ a: 'gateAtk', g: g.id, gt: gt.id })); }); return out; };
})();
