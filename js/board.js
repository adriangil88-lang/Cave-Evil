/* Cave Evil digital – decks, floor, squads, movement (rules p.20-23, 34-36) */
(function (root) {
'use strict';
const CE = root.CE;
const { key, pk, nb, dist } = CE;

/* ---------- decks ---------- */
CE.boxed = (S, u) => { S.cards[u].gone = 1; };
CE.drawConj = function (S, k, quiet) {
  if (!S.deck[k].length) { S.deck[k] = CE.shuffle(S, S.disc[k].splice(0)); if (!quiet) CE.log(S, 'Se baraja el descarte del mazo ' + CE.DECKNAME[k] + '.'); }
  return S.deck[k].length ? S.deck[k].shift() : null;
};
CE.kindOf = (S, u) => u == null ? 'none' : CE.def(S, u).kind;
CE.DECKNAME = { b: 'Soborno', c: 'Construcción', s: 'Invocación', a: 'Abismo', x: 'Excavación' };
CE.drawX = function (S) {
  if (!S.deck.x.length) S.deck.x = CE.shuffle(S, Array.from(new Set(S.disc.x.splice(0))));
  if (!S.deck.x.length) { // cards lost in abandoned digs: rebuild from the box
    const held = new Set(); Object.values(S.groups).forEach(g => { if (g.dig) { held.add(g.dig.card); held.add(g.dig.final); } }); if (S.pend && S.pend.card) held.add(S.pend.card);
    S.deck.x = CE.shuffle(S, Object.values(S.cards).filter(c => CE.EXC.includes(c.def) && !c.gone && !held.has(c.uid)).map(c => c.uid));
  }
  return S.deck.x.shift();
};
/* draw excavation cards until a tile appears; event cards are set aside (returned to the discard afterwards) */
CE.drawTile = function (S) {
  const aside = []; let u = null;
  for (let i = 0; i < 80; i++) { const c = CE.drawX(S); if (c == null) break; if (CE.DEFS[S.cards[c].def].kind === 'event') aside.push(c); else { u = c; break; } if (!S.deck.x.length && !S.disc.x.length) break; }
  aside.forEach(c => S.disc.x.push(c)); if (u != null) S.disc.x.push(u); return u;
};
CE.discardConj = (S, u) => { const d = CE.def(S, u); S.disc[d.deck].push(u); };

/* ---------- floor (items/spells/resources lying on hexes) ---------- */
CE.floor = (S, k, mk) => { let f = S.floor[k]; if (!f && mk) f = S.floor[k] = { res: [0, 0, 0], cards: [] }; return f; };
CE.floorRes = (S, k, r) => { const f = CE.floor(S, k, true); for (let i = 0; i < 3; i++) f.res[i] += r[i] || 0; };
CE.floorCard = (S, k, u) => { CE.floor(S, k, true).cards.push(u); };
CE.cleanFloor = (S) => { for (const k of Object.keys(S.floor)) { const f = S.floor[k]; if (!f.cards.length && !f.res[0] && !f.res[1] && !f.res[2]) delete S.floor[k]; } };

/* ---------- groups ---------- */
CE.hostileTo = (S, g, o) => o.owner !== g.owner && (o.owner < 0 || g.owner < 0 || true);
CE.adjHostiles = function (S, g, pos) {
  pos = pos || g.pos; const nbs = new Set(nb(pos)); const out = [];
  for (const o of Object.values(S.groups)) { if (o.id === g.id || !o.pos || o.inert || o.beast === 'goat') continue; if (o.owner === g.owner && g.owner >= 0) continue; if (g.owner < 0 && o.owner < 0) continue; if (nbs.has(o.pos)) out.push(o); }
  return out;
};
CE.alive = (S, p) => S.players[p].alive;
/* seats in turn order (clockwise from the first player) and living rivals */
CE.seats = (S) => S.players.map((_, i) => (S.first + i) % S.players.length);
CE.foes = (S, p) => CE.seats(S).filter(x => x !== p && S.players[x].alive);
CE.crystals = (S, except) => (S.lair || []).map((L, i) => (i === except ? null : L.crystal)).filter(Boolean);
CE.freeSlots = (S, p) => ['I', 'II', 'III', 'IV', 'V'].filter(s => !CE.playerGroups(S, p).some(g => g.slot === s) && !(S.eyes || []).some(e => e.owner === p && e.slot === s));
CE.removeGroupIfEmpty = (S, g) => { if (!g.cards.length) { delete S.groups[g.id]; return true; } return false; };

/* movement points */
CE.itemMoveBonus = function (S, g) {
  let b = 0; const nm = (u) => CE.def(S, u).name.toLowerCase();
  for (const u of CE.items(S, g)) { const d = CE.def(S, u); if (d.fx.mv && d.kind !== 'spell') { if (/necro species/i.test(d.text)) { if (CE.creatures(S, g).some(c => (CE.def(S, c).species || []).some(s => /necro/i.test(s)))) b += d.fx.mv; } else b += d.fx.mv; } }
  for (const u of CE.creatures(S, g)) { if (/death thruster/.test(nm(u))) b += 1; }
  return b;
};
// Larval Corpse Pile: other Smalls in the squad move 4; Fungal Follower never slows the squad down
CE.rateIn = (S, g, u) => { const base = CE.moveRate(S, u); if (CE.def(S, u).size === 'S' && CE.creatures(S, g).some(c => c !== u && /^larval corpse pile/i.test(CE.def(S, c).name)) && !/^larval corpse pile/i.test(CE.def(S, u).name)) return Math.max(base, 4); return base; };
CE.rateSkip = (S, cr, u) => /^fungal follower/i.test(CE.def(S, u).name) && cr.some(c => c !== u && !/^fungal follower/i.test(CE.def(S, c).name));
CE.moveHalved = (S, g) => g.cards.some(u => CE.def(S, u).fx.mvHalf);
CE.squadMove = function (S, g) {
  const cr = CE.creatures(S, g); if (!cr.length) return 0; const bonus = CE.itemMoveBonus(S, g); let m = 99;
  for (const u of cr) { if (CE.rateSkip(S, cr, u)) continue; let r = CE.rateIn(S, g, u) + bonus; if (CE.moveHalved(S, g)) r = Math.floor(r / 2); m = Math.min(m, r - (S.cards[u].mu || 0)); }
  if (g.cards.some(u => /death thruster/i.test(CE.def(S, u).name)) && m > 6) m = 6;
  return Math.max(0, m);
};
CE.fullRate = function (S, g) { const cr = CE.creatures(S, g); const bonus = CE.itemMoveBonus(S, g); let m = 99; for (const u of cr) { if (CE.rateSkip(S, cr, u)) continue; let r = CE.rateIn(S, g, u) + bonus; if (CE.moveHalved(S, g)) r = Math.floor(r / 2); m = Math.min(m, r); } return m === 99 ? 0 : m; };
CE.burrowOf = (S, cards) => { let b = 0; for (const u of cards) { const n = CE.def(S, u).name.toLowerCase(); if (/unknown ghost/.test(n)) b = Math.max(b, 99); else if (/salaman|^ghoul witch/.test(n)) b = Math.max(b, /witch/.test(n) ? 4 : 1); } return b; };
CE.canAct = (S, g) => CE.creatures(S, g).length > 0 && CE.creatures(S, g).every(u => !S.cards[u].ac) && !g.noAct;
CE.isFrozen = (S, g) => g.frozen > 0;
CE.shielded = (S, o) => o.cards.some(u => /^crystal shield/i.test(CE.def(S, u).name));
CE.lich = (S, o) => !!o && o.cards.some(u => /^lich knight/i.test(CE.def(S, u).name));   // Lich Knight: any enemy Spell or Item is reflected back to the casting squad or creature   // Crystal Shield: ignore spells played; Lich Knight: enemy spells and items are turned away (approximation of 'reflect')   // Crystal Shield: ignore spells played against the squad
CE.markActed = (S, g) => { if (!g.hh && CE.creatures(S, g).some(u => /^hallway horror/i.test(CE.def(S, u).name)) && g.owner >= 0 && S.ph === 'sq') { g.hh = 1; CE.creatures(S, g).forEach(u => { S.cards[u].mu = 99; }); return; }   // Hallway Horror: may attack twice in one turn
  CE.creatures(S, g).forEach(u => { S.cards[u].ac = 1; S.cards[u].mu = 99; }); };
CE.endMove = (S, g) => { CE.creatures(S, g).forEach(u => { S.cards[u].mu = 99; }); };

/* carrying capacity for items/spells */
CE.itemSlots = function (S, g) {
  let n = 0; for (const u of CE.creatures(S, g)) n += CE.cap(S, u); const d = (u) => CE.def(S, u);
  for (const u of g.cards) { if (/cart/i.test(d(u).name) && d(u).kind === 'item') n += 3; if (/^backpack/i.test(d(u).name)) n += 1; }
  return n;
};
CE.itemCost = (S, u) => { const d = CE.def(S, u); if (d.kind === 'trinket') return 0; if (/^cart|cart$/i.test(d.name) || /cave cart|crap cart/i.test(d.name)) return 0; if (/necrovat/i.test(d.name)) return 2; return 1; };
CE.itemUse = (S, g) => g.cards.filter(u => { const k = CE.def(S, u).kind; return k === 'item' || k === 'spell'; }).reduce((s, u) => s + CE.itemCost(S, u), 0);
CE.canTake = (S, g, u) => { const d = CE.def(S, u); if (d.kind === 'trinket') return true; if (d.kind === 'spell') { const cs = CE.creatures(S, g); if (cs.length && cs.every(c => /^vapor/i.test(CE.def(S, c).name)) && !g.cards.some(x => /^(cart|backpack)/i.test(CE.def(S, x).name))) return false; } /* Vapor cannot carry spells on its own */ if (/only a large may carry/i.test(d.text) && !CE.creatures(S, g).some(c => CE.def(S, c).size === 'L')) return false; return CE.itemUse(S, g) + CE.itemCost(S, u) <= CE.itemSlots(S, g); };

CE.pickupAt = function (S, g, k) {
  if (g.owner >= 0 && S.aw && S.aw.eyes && S.aw.eyes.pos === k && CE.creatures(S, g).length) { S.aw.eyes = { g: g.id, last: k }; CE.log(S, 'Los Ojos Brillantes son recogidos.'); }
  const f = S.floor[k]; if (!f) return;
  if (f.res[0] || f.res[1] || f.res[2]) { for (let i = 0; i < 3; i++) g.res[i] += f.res[i]; CE.ev(S, { t: 'pick', pos: k, g: g.id }); f.res = [0, 0, 0]; }
  if (g.owner >= 0 && CE.creatures(S, g).length) for (const u of f.cards.slice()) { if (!CE.isCreature(S, u) && CE.canTake(S, g, u)) { g.cards.push(u); f.cards.splice(f.cards.indexOf(u), 1); CE.log(S, S.players[g.owner].name + ' recoge ' + CE.def(S, u).name + '.'); } }
  CE.cleanFloor(S);
};

/* ---------- reachability ---------- */
CE.reach = function (S, g, cards) {
  // returns Map hex -> {c, prev, merge:gid|null}
  cards = cards || g.cards; const cr = cards.filter(u => CE.isCreature(S, u)); if (!cr.length) return new Map();
  const tmp = { cards, owner: g.owner, id: -1, pos: g.pos };
  let pts = 99; const bonus = CE.itemMoveBonus(S, g);
  for (const u of cr) { if (CE.rateSkip(S, cr, u)) continue; let r = CE.rateIn(S, g, u) + bonus; if (CE.moveHalved(S, g)) r = Math.floor(r / 2); pts = Math.min(pts, r - (S.cards[u].mu || 0)); }
  if (g.cards.some(u => /death thruster/i.test(CE.def(S, u).name))) pts = Math.min(pts, 6);
  const burrow = CE.burrowOf(S, cards); const res = new Map(); const start = g.pos;
  const ownerG = (k) => Object.values(S.groups).filter(o => o.pos === k && o.id !== g.id);
  const ghost = cr.some(u => /^shadow serpent lord/i.test(CE.def(S, u).name));   // Shadow Serpent Lord passes through one squad without combat
  const swarm = cr.length === 1 && /^maggot swarm/i.test(CE.def(S, cr[0]).name);   // Maggot Swarm alone: moves through any number of enemy squads without fighting
  const best = new Map(); best.set(start + '|0|0', 0); const q = [{ k: start, c: 0, b: 0, p: 0, prev: null }]; const prevMap = new Map(); prevMap.set(start + '|0|0', null);
  const pitGo = !!(S.aw && S.aw.k === 'pit' && S.aw.st === 'awake' && S.aw.go && cr.some(u => CE.def(S, u).kind === 'necro'));
  const pitNear = pitGo ? new Set([S.map.pit].concat(nb(S.map.pit))) : null;   // monsters next to the Pit never stop a necromancer heading for it
  const enemyCks = new Set(S.lair ? S.lair.filter((L, i) => i !== g.owner && S.players[i].alive).map(L => L.crystal) : []);
  const gtb = S.aw && S.aw.k === 'goat' && S.aw.st === 'awake' && S.aw.g && S.groups[S.aw.g]; const goatK = gtb ? gtb.pos : null; const isN = g.slot === 'N' && cr.some(u => CE.def(S, u).kind === 'necro');
  const hostAdj = (k) => { if (pitNear && pitNear.has(k)) return false; for (const n of nb(k)) for (const o of ownerG(n)) if (o.owner !== g.owner && !o.inert && o.beast !== 'goat' && !o.trapped) return true; return false; };   // squads stuck in a collapse can be passed
  const smallOnly = !cr.some(u => CE.def(S, u).size === 'L'); const statues = Object.values(S.groups).filter(o => o.pos && o.owner !== g.owner && o.cards.some(u => /^hideous statue/i.test(CE.def(S, u).name))).map(o => o.pos);
  const statueAdj = (k) => statues.some(sp => CE.isAdj(sp, k));
  const torchImmune = cr.every(u => { const d = CE.def(S, u); return d.deck === 's' || (d.species || []).some(x => /necro/i.test(x)) || d.kind === 'necro'; });   // Torch of Hell: Necro species and Summon creatures ignore it
  const torches = torchImmune ? [] : Object.values(S.groups).filter(o => o.pos && o.owner !== g.owner && o.cards.some(u => /^torch of hell/i.test(CE.def(S, u).name))).map(o => o.pos);
  const torchAdj = (k) => torches.some(tp => CE.isAdj(tp, k) || tp === k);
  const ghouls = Object.values(S.groups).filter(o => o.pos && o.owner >= 0 && g.owner >= 0 && o.owner !== g.owner && !o.trapped && o.cards.some(u => /^greater ghoul/i.test(CE.def(S, u).name) && S.cards[u].usedT !== S.turnNo)).map(o => o.pos);   // Greater Ghoul: on the rival's turn it stops one enemy squad within 2 spaces
  const ghoulNear = (k) => ghouls.some(gp => CE.dist(gp, k) <= 2);
  const gasSet = CE.gasSet(S);
  const devilImm = cr.every(u => { const d = CE.def(S, u); return d.kind === 'necro' || (d.species || []).some(x => /demon|undead|necro/i.test(x)); });   // Necrotic Devil: opponents must stay 3 spaces away unless attacked; Necro/Demon/Undead immune
  const devils = devilImm || g.owner < 0 ? [] : Object.values(S.groups).filter(o => o.pos && o.owner >= 0 && o.owner !== g.owner && !o.trapped && o.cards.some(u => /^necrotic devil/i.test(CE.def(S, u).name))).map(o => o.pos);
  const startStop = start !== undefined && hostAdj(start) ? true : false;
  const gates = S.gates || [];
  let head = 0;
  while (head < q.length) {
    const cur = q[head++]; if (cur.c > pts) continue;
    const cs = cur.k + '|' + cur.b + '|' + cur.p; if (best.get(cs) < cur.c) continue;
    if (cur.c > 0 || true) {
      const occ = ownerG(cur.k); const friend = occ.find(o => o.owner === g.owner);
      const h = S.map.h[cur.k]; const pitWin = h && h.pit && S.aw && S.aw.k === 'pit' && S.aw.st === 'awake' && S.aw.go && cards.some(u => CE.def(S, u).kind === 'necro');
      const stopOK = h && h.o && (!h.pit || pitWin) && !gates.some(x => x.pos === cur.k) && !(S.eyes || []).some(e => e.pos === cur.k) && (!occ.length || (friend && !friend.hunk && CE.fits(S, friend.cards.concat(cards))));
      if (cur.c > 0 && stopOK && cur.k !== start) { /* returning to the starting space is not a move */ const old = res.get(cur.k); if (!old || old.c > cur.c) res.set(cur.k, { c: cur.c, key: cs, merge: friend ? friend.id : null }); }
    }
    if (cur.c >= pts || cur.st) continue;
    if (cur.c > 0 && ghoulNear(cur.k)) continue;   // paralyzed in fear: cannot continue moving
    const onlyPass = cur.c > 0 && hostAdj(cur.k); if (onlyPass && !(swarm || (ghost && cur.p === 0))) continue;            // must stop next to enemies / wandering monsters (a Shadow Serpent Lord may still pass through one squad)
    if (cur.c === 0 && startStop) { /* already engaged: may still step away */ }
    for (const n of nb(cur.k)) {
      const h = S.map.h[n]; let nb_ = cur.b;
      const occ = ownerG(n);
      let pass = 0; if (occ.some(o => o.owner !== g.owner)) { if (!(ghost || swarm) || (cur.p && !swarm) || occ.some(o => o.owner === g.owner || o.beast || o.inert || o.prot || o.trapped) || enemyCks.has(n) || !h || !h.o) continue; pass = 1; }
      else if (onlyPass) continue;
      if (gasSet.has(n)) continue;   // Gas Bomb: no squad may enter
      if (h && h.carcass) continue;   // Bloated Worm carcass blocks the tunnel until excavated
      if (gates.some(x => x.pos === n && x.owner !== g.owner)) continue;   // Iron Gate: enemies cannot enter its hex (they must destroy it first)
      if (devils.some(dp => CE.dist(dp, n) <= 3 && CE.dist(dp, n) < CE.dist(dp, cur.k))) continue;   // cannot come closer than 3 spaces to a Necrotic Devil
      if (enemyCks.has(n)) continue;   // an enemy Chthonic Crystal is treated like an enemy: nobody may enter its hex
      if (goatK && !isN && CE.isAdj(n, goatK)) continue;
      if (smallOnly && statueAdj(n)) continue;
      if (torchAdj(n)) continue;   // Torch of Hell: 1-space radius cannot be approached by enemies   // Hideous Statue: surroundings unapproachable by Small and Medium enemies   // never walk next to the awake Goat (non-necromancer squads die)
      const friend = occ.find(o => o.owner === g.owner);
      if (friend) { if (!CE.fits(S, friend.cards.concat(cards))) continue; }   // basic game: may merge (stop there); crowded-tunnel pass-through is advanced
      if (!h || !h.o) { if (!burrow || cur.b >= burrow || !h || h.steel || h.lair != null) { if (!(burrow && (!h || (!h.steel && h.lair == null)) && cur.b < burrow)) continue; } nb_ = cur.b + 1; }
      const np = cur.p + pass; const nc = cur.c + 1; const ns = n + '|' + nb_ + '|' + np; if (nc > pts) continue; if (best.has(ns) && best.get(ns) <= nc) continue;
      best.set(ns, nc); prevMap.set(ns, cs); q.push({ k: n, c: nc, b: nb_, p: np, st: !!friend && !S.opts.adv });
    }
  }
  res.forEach((v, k) => { const path = []; let cs = v.key; while (cs) { path.push(cs.split('|')[0]); cs = prevMap.get(cs); } v.path = path.reverse(); });
  return res;
};

/* merge two groups (b into a) – used after moves and by abilities */
CE.mergeInto = function (S, a, b) {
  a.cards = a.cards.concat(b.cards); for (let i = 0; i < 3; i++) a.res[i] += b.res[i]; if (S.aw && S.aw.eyes && S.aw.eyes.g === b.id) S.aw.eyes.g = a.id; delete S.groups[b.id];
};
CE.splitGroup = function (S, g, cards, res, pos, owner, slot) {
  const ng = CE.newGroup(S, { owner: owner == null ? g.owner : owner, slot, pos: pos || g.pos, cards: cards.slice(), res: (res || [0, 0, 0]).slice() });
  g.cards = g.cards.filter(u => !cards.includes(u)); for (let i = 0; i < 3; i++) g.res[i] -= (res || [0, 0, 0])[i];
  return S.groups[ng];
};

/* perform a (possibly partial) squad move; returns {ok, err, gid} */
CE.doMove = function (S, gid, cards, res, to) {
  let g = S.groups[gid]; if (!g) return { ok: false, err: 'no group' };
  const all = !cards || cards.length >= g.cards.length; cards = all ? g.cards.slice() : cards;
  const R = CE.reach(S, g, cards); const r = R.get(to); if (!r) return { ok: false, err: 'unreachable' };
  const hasNec = cards.some(u => CE.def(S, u).kind === 'necro' && !CE.def(S, u).mini) && g.slot === 'N';
  let mover = g;
  if (!all) {
    if (hasNec) { // leftovers stay behind as a new squad
      const left = g.cards.filter(u => !cards.includes(u)); const slots = CE.freeSlots(S, g.owner); const leftRes = [0, 0, 0].map((_, i) => g.res[i] - (res ? res[i] : g.res[i]));
      if (left.length) { if (!slots.length) return { ok: false, err: 'no slot' }; const ng = CE.newGroup(S, { owner: g.owner, slot: slots[0], pos: g.pos, cards: left, res: leftRes }); g.cards = cards.slice(); g.res = [g.res[0] - leftRes[0], g.res[1] - leftRes[1], g.res[2] - leftRes[2]]; }
    } else {
      const slots = CE.freeSlots(S, g.owner); if (!slots.length) return { ok: false, err: 'no slot' };
      mover = CE.splitGroup(S, g, cards, res || [0, 0, 0], g.pos, g.owner, slots[0]);
    }
  }
  const from = g.pos; const steps = r.path.slice(1); let n = 0;
  for (const k of steps) { n++; mover.pos = k; CE.pickupAt(S, mover, k); }
  CE.creatures(S, mover).forEach(u => { S.cards[u].mu = (S.cards[u].mu || 0) + n; });
  CE.ev(S, { t: 'move', g: mover.id, from, to, path: r.path, p: mover.owner });
  if (n && mover.owner >= 0) { const gh = Object.values(S.groups).filter(o => o.pos && o.owner >= 0 && o.owner !== mover.owner && !o.trapped && CE.dist(o.pos, mover.pos) <= 2).map(o => [o, o.cards.find(u => /^greater ghoul/i.test(CE.def(S, u).name) && S.cards[u].usedT !== S.turnNo)]).find(x => x[1] != null);
    if (gh && r.path.slice(1).some(k => CE.dist(gh[0].pos, k) <= 2)) { S.cards[gh[1]].usedT = S.turnNo; CE.log(S, 'Greater Ghoul paraliza de miedo a la escuadra: no puede seguir moviéndose este turno.', { shade: [mover.pos] }); } }
  if (n) CE.log(S, S.players[mover.owner].name + ' mueve escuadra ' + (mover.slot || '') + ' (' + n + ').', { shade: [from, to] });
  if (r.merge && S.groups[r.merge]) { const f = S.groups[r.merge]; if (mover.slot === 'N') { CE.mergeInto(S, mover, f); } else { CE.mergeInto(S, f, mover); mover = f; } CE.log(S, 'Las escuadras se fusionan en ' + mover.slot + '.'); }
  if (!S.groups[g.id]) { /* source emptied */ }
  else if (!g.cards.length) delete S.groups[g.id];
  // an awake Evil Black Old Goat eviscerates any non-necromancer squad that moves next to it
  { const gt = S.aw && S.aw.k === 'goat' && S.aw.st === 'awake' && S.aw.g && S.groups[S.aw.g]; const mg = S.groups[mover.id];
    if (gt && mg && !mg.beast && !(mg.owner >= 0 && CE.hasNecro(S, mg) && mg.slot === 'N') && CE.isAdj(mg.pos, gt.pos)) { CE.log(S, 'El Cabrón destripa una escuadra que se acercó.', { shade: [mg.pos] }); CE.ev(S, { t: 'death', pos: mg.pos }); CE.creatures(S, mg).forEach(u => S.cards[u].gone = 1); delete S.groups[mg.id]; return { ok: true, gid: mover.id, n, dead: true }; } }
  return { ok: true, gid: mover.id, n };
};
})(typeof window !== 'undefined' ? window : globalThis);
