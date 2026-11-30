/* Cave Evil digital – game set-up (rules p.5-8) */
(function (root) {
'use strict';
const CE = root.CE;
const { key, pk, nb, add, dist, DIRS } = CE;

CE.hx = (S, k) => S.map.h[k];
CE.isOpen = (S, k) => { const h = S.map.h[k]; return !!(h && h.o); };
CE.PITROOM = CE.disc('0,0', 2);

CE.addTile = function (S, type, cells, owner, extra) {
  const id = ++S.map.tid; S.map.tiles.push({ id, type, cells, owner: owner == null ? -1 : owner });
  const T = CE.TILES[type];
  cells.forEach(k => { const h = S.map.h[k] = S.map.h[k] || {}; h.o = 1; h.col = 0; h.tt = type; h.tile = id; });
  return id;
};
CE.placeShape = function (type, anchor, rot, mir, atCell) {
  // returns list of keys for the tile; "atCell" index of the tile cell that lands on anchor
  const T = CE.TILES[type]; let cs = T.c.map(c => mir ? CE.mirHex(c[0], c[1]) : c.slice());
  cs = cs.map(c => CE.rotHex(c[0], c[1], rot));
  const o = cs[atCell || 0]; const [aq, ar] = CE.pk(anchor);
  return cs.map(c => (aq + c[0] - o[0]) + ',' + (ar + c[1] - o[1]));
};
CE.pitOf = (type, cells, rot, mir, atCell) => { const T = CE.TILES[type]; if (!T.pit) return null; const idx = T.c.findIndex(c => c[0] === T.pit[0] && c[1] === T.pit[1]); return cells[idx]; };

function buildMap(S) {
  S.map = { h: {}, tiles: [], tid: 0 };
  CE.PITROOM.forEach(k => { const h = S.map.h[k] = { o: 1, tt: 'pit', tile: 0 }; });
  S.map.h['0,0'].pit = 1; S.map.pit = '0,0';
  const n = S.np;
  S.lair = []; S.throne = [];
  const LR = CE.LAIR;
  const lay = (p, hall, E, rot, at, art, di) => {
    CE.addTile(S, 'greathall', hall, p);
    const lair = LR.c.map(at), far = at(LR.cr);
    lair.forEach(k => { S.map.h[k] = { o: 1, tt: 'lair', tile: 0, lair: p }; });
    S.map.h[far].crystal = p; S.lair[p] = { cells: lair, crystal: far, hallEnd: E, art, dir: di };
    // jagged corrupted steel around the lair (not across the opening)
    const opn = new Set(LR.op.map(at)); const steel = new Set(); lair.forEach(k => nb(k).forEach(n => { if (!opn.has(n) && (!S.map.h[n] || (!S.map.h[n].o && !S.map.h[n].steel))) steel.add(n); }));
    steel.forEach(k => { S.map.h[k] = { o: 0, steel: 1 }; });
  };
  if (n <= 2) {
    // 2 players: Great Halls W and E along the axes; the module's 2-player set-up
    for (let p = 0; p < n; p++) {
      const di = [3, 0][p], d = DIRS[di];
      const hall = []; for (let i = 0; i < 6; i++) hall.push(key(d[0] * (3 + i), d[1] * (3 + i)));
      const E = hall[5];
      let rot = 0; for (; rot < 6; rot++) { const v = CE.rotHex(1, 0, rot); if (v[0] === -d[0] && v[1] === -d[1]) break; }
      const [eq, er] = CE.pk(E), en = CE.rotHex(LR.en[p % 2][0], LR.en[p % 2][1], rot);
      lay(p, hall, E, rot, (c) => { const v = CE.rotHex(c[0], c[1], rot); return key(v[0] - en[0] + eq, v[1] - en[1] + er); }, 'Lair_' + (p % 2 + 1), di);
    }
    // thronerooms and tunnels (2 players: 4 thronerooms; each player 1+2 extra)
    [2, 1, 5, 4].forEach((di) => {
      const d = DIRS[di]; const tun = [0, 1, 2].map(j => key(d[0] * (3 + j), d[1] * (3 + j)));
      CE.addTile(S, 'tunnel', tun, -1);
      const c = key(d[0] * 7, d[1] * 7); const cells = [c].concat(nb(c));
      CE.addTile(S, 'throneroom', cells, -1); S.map.h[c].pit = 1; S.throne.push(c);
    });
    return;
  }
  // 3 players: the module's 3-player set-up (3p_setup.vsav). Seats clockwise: North, East, South-west; four Tunnel + Throneroom pairs
  // (the fourth, on the west side, points at the empty seat). Halls start on the ring next to the Pit room, not necessarily on an axis.
  const seat = [
    { hall: [[1, -3], [1, -4], [1, -5], [1, -6], [1, -7], [1, -8]], rot: 1, t: [1, -10], art: 'Lair_1' },
    { hall: [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]], rot: 4, t: [6, 4], art: 'Lair_2' },
    { hall: [[-3, 2], [-4, 3], [-5, 4], [-6, 5], [-7, 6], [-8, 7]], rot: 0, t: [-10, 7], art: 'Lair_2' }];
  seat.forEach((o, p) => {
    const hall = o.hall.map(c => key(c[0], c[1]));
    lay(p, hall, hall[5], o.rot, (c) => { const v = CE.rotHex(c[0], c[1], o.rot); return key(v[0] + o.t[0], v[1] + o.t[1]); }, o.art, -1);
  });
  [[[3, -5], [3, -4], [3, -3]], [[3, -1], [4, -1], [5, -1]], [[-2, 3], [-3, 4], [-4, 5]], [[-4, -1], [-3, -1], [-2, -1]]].forEach(t => CE.addTile(S, 'tunnel', t.map(c => key(c[0], c[1])), -1));
  [[4, -7], [7, -2], [-5, 7], [-6, -1]].forEach(c => { const k = key(c[0], c[1]); CE.addTile(S, 'throneroom', [k].concat(nb(k)), -1); S.map.h[k].pit = 1; S.throne.push(k); });
}

CE.newGame = function (opts) {
  opts = Object.assign({ seed: (Date.now() & 0x7fffffff), adv: true, prot: true, bd: true, players: [{ name: 'Jugador 1', ai: false }, { name: 'Jugador 2', ai: true, level: 2 }] }, opts || {});
  const S = { v: 1, seed: opts.seed, rng: opts.seed >>> 0, uid: 0, gid: 0, turnNo: 0, opts: { long: !!opts.long, adv: !!opts.adv, prot: !!opts.prot, bd: !!opts.bd }, np: Math.max(2, Math.min(3, (opts.players || []).length || 2)), cards: {}, groups: {}, floor: {}, log: [], fx: [] };
  S.players = opts.players.slice(0, 3).map((p, i) => Object.assign({ name: 'J' + (i + 1), ai: false, level: 2, alive: true, hand: [], ke: 0, kw: 0, killed: [], once: false, necro: null, evq: [] }, p));
  buildMap(S); CE.regBeasts && CE.regBeasts();
  // decks
  S.deck = { b: [], c: [], s: [], a: [], x: [] }; S.disc = { b: [], c: [], s: [], a: [], x: [] };
  const BDNAMES = ['demonic wind', 'necrotic devil'];
  ['b', 'c', 's', 'a'].forEach(k => CE.CONJ[k].forEach(id => { const d = CE.DEFS[id]; if (!S.opts.bd && k === 'a' && BDNAMES.includes(d.name.toLowerCase())) return; S.deck[k].push(CE.mk(S, id)); }));
  CE.EXC.forEach(id => { const d = CE.DEFS[id]; if (d.bd && !S.opts.prot) return; S.deck.x.push(CE.mk(S, id)); });
  Object.keys(S.deck).forEach(k => CE.shuffle(S, S.deck[k]));
  S.protDeck = S.opts.prot ? CE.shuffle(S, CE.PROT.map(id => CE.mk(S, id))) : [];
  S.monks = CE.shuffle(S, CE.MONK.length ? Array.from({ length: 4 }, () => CE.mk(S, CE.MONK[0])) : []);
  // awakening card
  const awIds = CE.AW.map(a => a.id).filter(id => S.opts.adv || CE.DEFS[id].name !== 'Evil Black Old Goat');
  const AWKEY = { 'Pit of Infinite Shadow': 'pit', 'Darkest Evil Bitch': 'bitch', 'Darkest Statue of Death': 'statue', 'Eternal Evil Emperor': 'emperor', 'Evil Black Old Goat': 'goat' };
  const names = Object.keys(AWKEY).filter(n => S.opts.adv || n !== 'Evil Black Old Goat');
  S.aw = { k: AWKEY[names[CE.rnd(S, names.length) - 1]], st: 'hidden', pitOpen: false };
  // necromancers
  const necs = CE.shuffle(S, CE.NECRO.slice());
  for (let p = 0; p < S.np; p++) {
    const P = S.players[p]; const nu = CE.mk(S, necs[p]); P.necro = nu;
    const g = CE.newGroup(S, { owner: p, slot: 'N', pos: S.lair[p].crystal, cards: [nu] });
    P.col = p;
    // starting hand: 1 necromonk, 2 bribe, 1 construct, 1 summon (events discarded and redrawn)
    P.hand.push(S.monks.pop());
    const give = (k, n) => { for (let i = 0; i < n; i++) { let u; do { u = CE.drawConj(S, k, true); } while (CE.def(S, u).kind === 'event' && (CE.boxed(S, u), true)); P.hand.push(u); } };
    give('b', 2); give('c', 1); give('s', 1);
  }
  // first player
  let rolls = S.players.map(() => CE.d(S, 12)); const topTie = () => rolls.filter(r => r === Math.max(...rolls)).length > 1; while (topTie()) rolls = S.players.map(() => CE.d(S, 12));
  S.first = opts.first != null ? opts.first : rolls.indexOf(Math.max(...rolls));
  if (S.lair && S.throne) { const ck = S.lair[S.first].crystal; S.throne.sort((a, b) => CE.dist(a, ck) - CE.dist(b, ck) || (a < b ? -1 : 1));
    { const ang = (k) => { const q = CE.px(k, 1); return Math.atan2(q[1], q[0]); }; const near = S.throne[0]; const a0 = ang(near); S.throne.sort((a, b) => ((ang(a) - a0 + 4 * Math.PI) % (2 * Math.PI)) - ((ang(b) - a0 + 4 * Math.PI) % (2 * Math.PI))); } }   // Throneroom 1 is nearest the first player; 2, 3, 4 follow clockwise
  S.turn = S.first; S.cycle = 1;   // Throneroom 1 is the one nearest the first player
  // eye track: 2-3 players -> reveal 12, awaken 23, lap 29
  S.eye = 0; S.track = S.np >= 4 ? { reveal: 14, awaken: 26, lap: 29, revealed2: false } : { reveal: 12, awaken: 23, lap: 29, revealed2: false };   // the Awaken icon arrives earlier in 2-3 player games
  // beginning spawn: a spawn roll for each pit (Pit + four thronerooms)
  [S.map.pit].concat(S.throne).forEach(k => CE.spawnRoll(S, k, { at: k, begin: true }));
  CE.log(S, 'Comienza la partida. Empieza ' + S.players[S.first].name + '.');
  S.ph = 'startRes'; S.pend = { t: 'startRes', who: S.first, done: [] };
  return S;
};

/* ---------- guided scenario «La primera escaramuza»: a prepared position to learn fighting (used by the tutorial) ---------- */
CE.newSkirmish = function (name, which) {
  if (which === 'flank') return CE.newFlank(name);
  if (which === 'eye') return CE.newEye(name);
  if (which === 'chain') return CE.newChain(name);
  if (which === 'crystal') return CE.newCrystal(name);
  if (which === 'lich') return CE.newLich(name);
  if (which === 'attacktite') return CE.newAttacktite(name);
  if (which === 'lightning') return CE.newLightning(name);
  if (which === 'economy') return CE.newEconomy(name);
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: false, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);   // starting resources, the first draw…
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) { N.pos = '-11,3'; }
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['c28', 'c67']);       // Gore Warrior + Ugly Ogre
  mkg({ owner: 0, slot: 'II', pos: '-10,1' }, ['c35', 'm08']);      // Hunched One + Necromonk
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-6,0' }, ['b58', 'c36'])].scn = 'E';         // enemy squad: Ratman + Hunched One
  S.groups[mkg({ owner: -1, pos: '-11,1', wm: true }, ['b57'])].scn = 'W';              // a wandering Ratmen next to the squads
  S.scenario = 'skirmish'; CE.log(S, 'Escenario: la primera escaramuza.');
  return S;
};

/* second guided scenario «Cerco en la guarida»: an enemy raider squad inside your lair, to learn flanking */
CE.newFlank = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: false, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['c28']);      // Gore Warrior
  mkg({ owner: 0, slot: 'II', pos: '-10,1' }, ['c36']);     // Hunched One
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-8,0' }, ['c67', 'b57'])].scn = 'E';   // raider squad: Ugly Ogre + Ratmen
  S.scenario = 'flank'; CE.log(S, 'Escenario: cerco en la guarida.');
  return S;
};
/* third guided scenario «El Ojo y la bomba»: Floating Eye (peek at the rival's hand) and bombs */
CE.newEye = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: false, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) N.pos = '-11,3';
  const EN = CE.playerGroups(S, 1).find(g => g.slot === 'N'); if (EN) EN.pos = '-6,0';   // rival Necromancer, at the end of the tunnel
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['c28', 'c22']);       // Gore Warrior + Floating Eye
  mkg({ owner: 0, slot: 'II', pos: '-10,1' }, ['c35', 'c67', 'c56']);      // Hunched One + Shrapnel Bomb
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-8,0' }, ['b58', 'b57'])].scn = 'E';   // two small raiders in the tunnel
  S.scenario = 'eye'; CE.log(S, 'Escenario: el Ojo y la bomba.');
  return S;
};

/* fourth guided scenario «Un Hellion contra todos»: chained fights with the High Hellion */
CE.newChain = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: true, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) N.pos = '-11,3';
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['a33', 'c28']);       // High Hellion + Gore Warrior
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-9,0' }, ['c32', 'c01'])].scn = 'E';   // Haunter + Bat Web
  S.groups[mkg({ owner: 1, slot: 'II', pos: '-10,1' }, ['s60'])].scn = 'E';         // Stabbist
  S.scenario = 'chain'; CE.log(S, 'Escenario: un Hellion contra todos.');
  return S;
};
/* fifth guided scenario «Asalto al Cristal»: attack the rival's Chthonic Crystal (a way to win) */
CE.newCrystal = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: true, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const ck = S.lair[1].crystal;
  const pos = CE.nb(ck).find(k => S.map.h[k] && S.map.h[k].o && !CE.groupsAt(S, k).length);
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) { const q = CE.nb(pos).find(k => k !== ck && S.map.h[k] && S.map.h[k].o && !CE.groupsAt(S, k).length); if (q) N.pos = q; }
  mkg({ owner: 0, slot: 'I', pos }, ['a33', 's60', 'c67']);       // High Hellion + Stabbist + Ugly Ogre, next to the rival crystal
  S.scenario = 'crystal'; CE.log(S, 'Escenario: asalto al Cristal.');
  return S;
};
/* sixth guided scenario «El Caballero Lich»: a Lich Knight reflects enemy spells */
CE.newLich = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: true, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) N.pos = '-11,3';
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['c28', 's02']);                       // Gore Warrior + Mind Control
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-8,0' }, ['s41', 'b58'])].scn = 'L';    // Lich Knight + Ratman: reflects spells
  S.groups[mkg({ owner: 1, slot: 'II', pos: '-9,1' }, ['c67'])].scn = 'E';         // Ugly Ogre: a fair target
  S.scenario = 'lich'; CE.log(S, 'Escenario: el Caballero Lich.');
  return S;
};
/* seventh guided scenario «Attacktite»: fights each defending creature separately */
CE.newAttacktite = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: true, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) N.pos = '-11,3';
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['a09']);                                   // Attacktite
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-9,0' }, ['c28', 'c01'])].scn = 'E';   // Gore Warrior + Bat Web
  S.scenario = 'attacktite'; CE.log(S, 'Escenario: Attacktite.');
  return S;
};

/* eighth guided scenario «Rayo en cadena»: trace the 6 linked spaces of Chain Lightning by hand */
CE.newLightning = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: true, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) N.pos = '-11,3';
  mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['c28', 's18']);                       // Gore Warrior + Chain Lightning
  S.groups[mkg({ owner: 1, slot: 'I', pos: '-9,0' }, ['b57'])].scn = 'E';
  S.groups[mkg({ owner: 1, slot: 'II', pos: '-7,0' }, ['b58'])].scn = 'E';
  S.groups[mkg({ owner: 1, slot: 'III', pos: '-5,0' }, ['c36'])].scn = 'E';        // three raiders in a row along the tunnel
  S.scenario = 'lightning'; CE.log(S, 'Escenario: rayo en cadena.');
  return S;
};
/* ninth guided scenario «Contratar y excavar»: hire a wandering monster with resources and start a dig */
CE.newEconomy = function (name) {
  const S = CE.newGame({ players: [{ name: name || 'Aprendiz', ai: false }, { name: 'IA Fácil', ai: true, level: 1 }], adv: false, prot: false, bd: true, seed: 20241, first: 0 });
  let n = 0; while (S.ph !== 'sq' && n++ < 200) CE.apply(S, CE.legal(S)[0]);
  const mkg = (o, defs) => CE.newGroup(S, Object.assign({ res: [0, 0, 0], cards: defs.map(d => CE.mk(S, d)) }, o));
  const N = CE.playerGroups(S, 0).find(g => g.slot === 'N'); if (N) N.pos = '-11,3';
  const a = mkg({ owner: 0, slot: 'I', pos: '-10,0' }, ['c28', 'c67']); S.groups[a].res = [4, 4, 4];     // carries resources to pay the hire
  mkg({ owner: 0, slot: 'II', pos: '-7,0' }, ['b13']);                                                    // Caveling: digs
  S.groups[mkg({ owner: -1, pos: '-11,1', wm: true }, ['b57'])].scn = 'W';                                  // wandering Ratmen, hireable
  S.scenario = 'economy'; CE.log(S, 'Escenario: contratar y excavar.');
  return S;
};
})(typeof window !== 'undefined' ? window : globalThis);
