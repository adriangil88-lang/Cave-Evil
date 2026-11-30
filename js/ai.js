/* Cave Evil digital – self-learning AI (linear action policy + state value, trained by self-play) */
(function (root) {
'use strict';
const CE = root.CE;
const { nb, dist } = CE;
const AI = CE.AI = {};

/* ---------- feature names & hand-tuned starting weights ---------- */
AI.NAMES = [
  'end', 'atkEV', 'atkNecro', 'atkWild', 'flank', 'subdue', 'hire', 'crystal', 'digEx', 'digCol',
  'mvEnemy', 'mvPit', 'mvDanger', 'mvRes', 'mvMerge', 'mvSplit', 'mvNecro', 'mvItem', 'mvAdj', 'mvHome',
  'invPow', 'invEye', 'invNew', 'invN', 'invItem', 'secondary', 'deckB', 'deckC', 'deckS', 'deckA',
  'keepPow', 'discNeed', 'place', 'bathe', 'goat', 'sac', 'mvEx', 'ranged',
  'vKill', 'vPow', 'vRes', 'vHand', 'vCrys', 'vThreat', 'vTiles',
  // optional decisions that used to be fixed rules, now scored and sampled like every other action
  'bAbil', 'gAbil', 'pSplit', 'bDres', 'bDup', 'bSpB', 'bSpO', 'oAtk', 'bUse', 'bSac', 'gSac', 'bEye', 'nEye',
  'kThr', 'pTele', 'pPsy', 'pIce', 'gPsy', 'gIce', 'cTele', 'dOdds', 'bBomb', 'gBomb', 'cAttr', 'cPath', 'cWind', 'cDeck', 'cSpot', 'cSpotF',
  'dkB', 'dkC', 'dkS', 'dkA'
];
AI.DEFAULT = [
  -0.4, 3.0, 8.0, 1.2, 0.6, 2.0, 1.0, 9.0, 1.1, 0.2,
  1.6, 0.6, -1.4, 0.6, 0.3, -0.2, -0.8, 0.4, 0.5, 0.0,
  2.0, -0.8, 0.5, 0.2, 0.6, 0.5, 0.0, 0.0, 0.0, 0.0,
  1.0, 0.6, 1.0, 3.0, 4.0, 0.0, 0.3, 1.5,
  2.0, 1.0, 0.3, 0.3, 1.2, -1.0, 0.1,
  -1.0, 2.0, 0.3, -3.0, 0.3, 1.2, 0.3, 1.5, 1.0, -2.0, 1.0, 0.2, 1.5,
  1.5, -0.5, -2.0, -0.5, 1.0, 0.8, 0.4, 4.0, 0.0, 2.0, 12.0, 8.0, 3.0, 0.5, 0.0, 0.0,
  0.0, 0.0, 0.0, 0.0
];
AI.W = AI.DEFAULT.slice();
AI.idx = {}; AI.NAMES.forEach((n, i) => AI.idx[n] = i);

/* ---------- tiny rng (not the game rng, so AI never alters the dice) ---------- */
let seedA = (Math.random() * 1e9) | 0;
AI.seed = (s) => { seedA = s >>> 0; };
const rnd = () => { seedA = (seedA + 0x6D2B79F5) >>> 0; let t = seedA; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- helpers ---------- */
const cphi = (x) => { // normal cdf
  const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
};
const pRound = (a, d) => { const s = Math.sqrt(2) * 3.452; return 1 - cphi((d - a) / s + 0.0) ; };   // P(a + r1 > d + r2), ties rerolled
const win2 = (p1, p2, p3) => p1 * p2 + p1 * (1 - p2) * p3 + (1 - p1) * p2 * p3;
const val = (S, u) => { const d = CE.def(S, u); const a = d.a || [5, 5, 5, 5, 5, 5]; const m = a.reduce((x, y) => x + y, 0) / 6; const sz = ({ L: 3, M: 2, S: 1, T: 0.5 })[d.size] || 1; return Math.max(0.5, sz * (0.5 + m / 12)); };
const gval = (S, g) => CE.creatures(S, g).reduce((s, u) => s + val(S, u), 0);
const powerOf = (S, g) => CE.creatures(S, g).reduce((s, u) => { const d = CE.def(S, u); const a = d.a || [5, 5, 5, 5, 5, 5]; return s + a.reduce((x, y) => x + y, 0) / 6; }, 0);
const kpOf = (S, g) => CE.creatures(S, g).reduce((s, u) => s + (({ L: 3, M: 2, S: 1, T: 0.5 })[CE.def(S, u).size] || 1), 0);

/* ---------- combat odds ---------- */
/* what the Floating Eye revealed: creatures in the rival's hand that his Necromancer squad could pay for (it may invoke them next turn), so that squad is more dangerous than its cards suggest */
AI.knownReinf = function (S, p, h) {
  const k = S.know && S.know[p]; if (!k || h.owner !== k.of || h.slot !== 'N' || S.turnNo - k.tn > 8) return 0;
  const pool = CE.poolRes(S, h).res.slice(); let tot = 0;
  k.hand.filter(u => S.players[h.owner].hand.includes(u) && CE.def(S, u).kind === 'creature').sort((x, y) => val(S, y) - val(S, x)).forEach(u => { const c = CE.def(S, u).cost || [0, 0, 0]; if (c.every((v, i) => v <= pool[i])) { c.forEach((v, i) => pool[i] -= v); tot += val(S, u) * 3; AI.knownUsed = (AI.knownUsed || 0) + 1; } });
  return tot; };
AI.sidesOdds = function (S, att, def, ranged, begin) {
  att.fl = CE.sideFlags(S, att); def.fl = CE.sideFlags(S, def); att.role = 'att'; def.role = 'def';
  const P = []; for (let i = 0; i < 6; i++) { const a = CE.sideAttr(S, att, def, i, 'att'), d = CE.sideAttr(S, def, att, i, 'def'); P.push(pRound(a, d)); }
  // attacker picks i (or forced begin); defender replies with a neighbour; third forced
  let best = 0; const first = begin != null ? [begin] : [0, 1, 2, 3, 4, 5];
  for (const i of first) { let worst = 1; for (const j of [(i + 5) % 6, (i + 1) % 6]) { const k = j === (i + 5) % 6 ? (i + 1) % 6 : (i + 5) % 6; worst = Math.min(worst, win2(P[i], P[j], P[k])); } best = Math.max(best, worst); }
  return best;
};
AI.odds = function (S, atkIds, tgtId, kind) {
  try {
    const r = CE.attackSides(S, atkIds, tgtId, kind === 'subdue' ? 'combat' : kind);
    return AI.sidesOdds(S, r.attSide, r.defSide, r.ranged, r.rangedBegin);
  } catch (e) { return 0.5; }
};
/* attribute choice during a fight (used by humans' auto-play too) */
CE.attrValues = function (S, who, lg) {   // attacker's chance of winning the fight for each attribute the chooser may pick
  const c = S.cmb; if (!c) return null;
  const att = c.att, def = c.def; if (!att.fl) att.fl = CE.sideFlags(S, att); if (!def.fl) def.fl = CE.sideFlags(S, def);
  const P = []; for (let i = 0; i < 6; i++) P.push(pRound(CE.sideAttr(S, att, def, i, 'att'), CE.sideAttr(S, def, att, i, 'def')));
  const needA = 2 - c.wins[0], needD = 2 - c.wins[1];
  // probability attacker wins fight given the sequence of remaining attributes
  const f = (seq, wa, wd) => { // seq: remaining attributes in order
    if (wa >= 2) return 1; if (wd >= 2) return 0; if (!seq.length) return wa > wd ? 1 : 0;
    const p = P[seq[0]]; return p * f(seq.slice(1), wa + 1, wd) + (1 - p) * f(seq.slice(1), wa, wd + 1);
  };
  const first = c.attrs[0];
  const total = (i) => { // value for attacker if attribute i is chosen now
    if (c.round === 0) { let worst = 1; for (const j of [(i + 5) % 6, (i + 1) % 6]) { const k = j === (i + 5) % 6 ? (i + 1) % 6 : (i + 5) % 6; worst = Math.min(worst, f([i, j, k], 0, 0)); } return worst; }
    if (c.round === 1) { const L = (first + 5) % 6, R = (first + 1) % 6; const k = i === L ? R : L; return f([i, k], c.wins[0], c.wins[1]) ; }
    return f([i], c.wins[0], c.wins[1]);
  };
  const vals = {}; for (const i of lg) vals[i] = total(i);
  return vals;
};
/* best attribute by pure calculation (used for a human's auto-play) */
CE.aiAttr = function (S, who, lg) {
  const vals = CE.attrValues(S, who, lg); if (!vals) return lg[0]; const attChooses = who === 'att'; let best = lg[0], bv = attChooses ? -1 : 2;
  for (const i of lg) { const v = vals[i]; if (attChooses ? v > bv : v < bv) { bv = v; best = i; } }
  return best;
};

/* ---------- state evaluation (from player p's view) ---------- */
AI.foeCk = function (S, p, pos) {   // nearest living rival's Chthonic Crystal (the Pit if there is none)
  const f = CE.foes(S, p).map(e => S.lair[e].crystal); if (!f.length) return S.map.pit; return f.sort((x, y) => dist(x, pos) - dist(y, pos))[0];
};
AI.state = function (S, p) {
  const me = S.players[p]; let fo = CE.foes(S, p); if (!fo.length) fo = [p];
  const mean = (f) => fo.reduce((s, e) => s + f(e), 0) / fo.length;
  const mine = CE.playerGroups(S, p), theirs = fo.flatMap(e => CE.playerGroups(S, e));
  const pw = (arr) => arr.reduce((s, g) => s + powerOf(S, g), 0) / 30;
  const res = (arr) => arr.reduce((s, g) => s + g.res[0] + g.res[1] + g.res[2], 0) / 12;
  const myCr = S.lair[p].crystal, enCrs = fo.map(e => S.lair[e].crystal);
  let myMin = 30, thMin = 30; mine.forEach(g => { if (g.pos) enCrs.forEach(c => { myMin = Math.min(myMin, dist(g.pos, c)); }); }); theirs.forEach(g => { if (g.pos) thMin = Math.min(thMin, dist(g.pos, myCr)); });
  const N = mine.find(g => g.slot === 'N'); let thr = 0; if (N) theirs.forEach(g => { if (g.pos && dist(g.pos, N.pos) <= 5) thr += powerOf(S, g) / 30; });
  const tiles = S.map.tiles.filter(t => t.owner === p).length - mean(e => S.map.tiles.filter(t => t.owner === e).length);
  const kmax = Math.max.apply(null, fo.map(e => S.players[e].ke + S.players[e].kw * 0.3));
  return [ (me.ke + me.kw * 0.3 - kmax) / 6, pw(mine) - pw(theirs) / fo.length, res(mine) - res(theirs) / fo.length, (me.hand.length - mean(e => S.players[e].hand.length)) / 6, (30 - myMin) / 30 - (30 - thMin) / 30, thr, tiles / 6 ];
};
AI.value = function (S, p, W) {
  if (S.over) return S.over.winner === p ? 100 : S.over.winner == null ? -20 : -100;
  const s = AI.state(S, p); let v = 0; for (let i = 0; i < s.length; i++) v += s[i] * W[AI.idx['vKill'] + i]; return v * 3;
};

/* ---------- action features ---------- */
const Z = () => new Array(AI.NAMES.length).fill(0);
AI.features = function (S, p, a) {
  const f = Z(); const I = AI.idx;
  const G = (id) => S.groups[id];
  switch (a.a) {
    case 'end': f[I.end] = 1; break;
    case 'attack': {
      const tg = G(a.tgt), atk = a.atk.map(G); const kind = a.kind || 'combat';
      const o = AI.odds(S, a.atk, a.tgt, kind); const tv = kpOf(S, tg), mv = atk.reduce((s, g) => s + kpOf(S, g), 0) * (kind === 'ranged' ? 0.2 : 1);
      const hasNec = tg.owner >= 0 && CE.hasNecro(S, tg);
      if (kind === 'subdue') { f[I.subdue] = (o * tv - (1 - o) * mv) / 3; break; }
      if (tg.owner >= 0) { f[I.atkEV] = (o * tv - (1 - o) * mv) / 3; if (hasNec) f[I.atkNecro] = o - 0.3; f[I.flank] = (a.atk.length - 1) * (o - 0.4); }
      else f[I.atkWild] = (o * tv * 0.5 - (1 - o) * mv) / 3 + 0.2;
      if (kind === 'ranged') f[I.ranged] = (o - 0.45) + (1 - o) * 0;
      break;
    }
    case 'hire': { const w = G(a.tgt); f[I.hire] = gval(S, w) / 3; break; }
    case 'crystal': { const g = G(a.g); const side = CE.mkSide(S, [g], 'att'); const def = CE.mkSide(S, [], 'def', { fixed: [12, 12, 12, 12, 12, 12] }); f[I.crystal] = AI.sidesOdds(S, side, def) - 0.2; break; }
    case 'dig': { f[a.mode === 'excavate' ? I.digEx : I.digCol] = 1; const g = G(a.g); if (g.dig) f[I.digEx] += 0.4; break; }
    case 'step': { f[I.mvEx] = 1; break; }
    case 'move': {
      const g = G(a.g); const myCr = S.lair[p].crystal; const enCr = AI.foeCk(S, p, G(a.g).pos); const pw = a.cards ? a.cards.reduce((s, u) => s + powerOf(S, { cards: [u] }) * 0 + (CE.def(S, u).a ? CE.def(S, u).a.reduce((x, y) => x + y, 0) / 6 : 4), 0) / 12 : powerOf(S, g) / 12;
      const from = g.pos, to = a.to; const isN = g.slot === 'N' && !a.cards;
      const dA = dist(from, enCr) - dist(to, enCr); f[I.mvEnemy] = (dA / 6) * Math.min(2, pw + 0.3);
      f[I.mvPit] = ((dist(from, S.map.pit) - dist(to, S.map.pit)) / 6) * (S.aw.k === 'pit' || S.aw.k === 'goat' || S.aw.k === 'statue' ? 1.5 : 0.5);
      if (isN) f[I.mvNecro] = 1; f[I.mvHome] = ((dist(from, myCr) - dist(to, myCr)) / 6) * (isN ? 1 : 0);
      const fl = S.floor[to]; if (fl) { f[I.mvRes] = (fl.res[0] + fl.res[1] + fl.res[2]) / 6; f[I.mvItem] = fl.cards.length; }
      if (a.merge) f[I.mvMerge] = 1; if (a.cards) f[I.mvSplit] = 1;
      // danger at destination
      let thr = 0; Object.values(S.groups).forEach(h => { if (h.owner === p || !h.pos || h.inert || h.beast === 'goat') return; const d = dist(h.pos, to); if (d <= 3) thr += powerOf(S, h) / 30 * (h.owner < 0 ? 0.6 : 1) + AI.knownReinf(S, p, h) / 30; });
      const own = a.cards ? pw : powerOf(S, g) / 30; f[I.mvDanger] = Math.max(0, thr - own) * 2;
      // fight prospects at destination
      const hostiles = Object.values(S.groups).filter(h => h.owner !== p && h.pos && !h.inert && h.beast !== 'goat' && CE.isAdj(h.pos, to));
      if (hostiles.length) { const hp = hostiles.reduce((s, h) => s + powerOf(S, h), 0); f[I.mvAdj] = Math.max(-2, Math.min(2, (powerOf(S, g) * (a.cards ? 0.5 : 1) - hp) / 25)); }
      break;
    }
    case 'invoke': {
      const d = CE.def(S, a.u); const cr = d.kind === 'creature';
      if (cr) { f[I.invPow] = val(S, a.u) / 2; f[I.invEye] = S.eye / 29; } else f[I.invItem] = d.kind === 'spell' ? 0.5 : 1;
      if (a.dest.k === 'new') f[I.invNew] = 1; if (a.dest.k === 'N') f[I.invN] = 1;
      break;
    }
    case 'secondary': f[I.secondary] = 1; f[I.deckB + 'bcsa'.indexOf(a.deck)] = 1; break;
    case 'draw': f[I.deckB + 'bcsa'.indexOf(a.deck)] = 1; break;
    case 'drawDisc': f[I.deckB + 'bcsa'.indexOf(a.deck)] = 0.5; f[I.keepPow] = 0.3; break;
    case 'keep': { const u = S.pend.u; const d = CE.def(S, u); f[I.keepPow] = d.kind === 'creature' ? val(S, u) / 2 : d.kind === 'item' ? 0.6 : d.kind === 'spell' ? 0.4 : 0.3; break; }
    case 'disc': {
      const u = S.pend.u; const d = CE.def(S, u); const N = S.groups[Object.values(S.groups).find(g => g.owner === p && g.slot === 'N').id];
      const hand = S.players[p].hand; let need = [0, 0, 0]; hand.forEach(h => { const c = CE.def(S, h).cost || [0, 0, 0]; for (let i = 0; i < 3; i++) need[i] += c[i]; });
      const have = CE.poolRes(S, N).res; const lack = Math.max(0, need[a.res] - have[a.res]);
      f[I.discNeed] = Math.min(4, lack) / 3 + d.cost[a.res] / 8 - 0.3 - (d.kind === 'creature' ? val(S, u) / 4 : 0); break;
    }
    case 'place': {
      const pd = S.pend; if (pd.events) { f[I.place] = 0; break; }
      const g = G(pd.g); f[I.place] = CE.scorePlacement(S, p, pd.opts[a.idx], pd.mode) / 4; break;
    }
    case 'kneel': f[I.goat] = 10; break;
    case 'goatfight': { const N = Object.values(S.groups).find(g => g.owner === p && g.slot === 'N'); const gt = G(S.aw.g); const nec = N.cards.filter(u => CE.def(S, u).kind === 'necro'); const att = CE.mkSide(S, [N], 'att', { only: nec }); att.its = []; const def = CE.mkSide(S, [gt], 'def'); f[I.goat] = AI.sidesOdds(S, att, def) * 6 - 1.5; break; }
    case 'bathe': f[I.bathe] = 0.4; break;
    case 'sac': {
      const N = Object.values(S.groups).find(g => g.owner === p && g.slot === 'N'); const d = CE.def(S, a.u); const hand = S.players[p].hand; let need = [0, 0, 0];
      hand.forEach(h => { const c = CE.def(S, h).cost || [0, 0, 0]; for (let i = 0; i < 3; i++) need[i] += c[i]; });
      const have = N ? CE.poolRes(S, N).res : [0, 0, 0]; let lack = 0, gain = 0; for (let i = 0; i < 3; i++) { lack += Math.max(0, need[i] - have[i]); gain += Math.min(d.cost[i], Math.max(0, need[i] - have[i])); }
      f[I.bSac] = 1; f[I.gSac] = gain / 3 + lack / 12 - val(S, a.u) / 4; f[I.sac] = 0.1; break;
    }
    case 'ability': f[I.bAbil] = 1; f[I.gAbil] = ((a.val || 0) - 4) / 4; if (a.split) f[I.pSplit] = 1; if (a.tele) f[I.pTele] = 1; break;
    case 'discardRes': f[I.bDres] = 1; break;
    case 'cast': { const m = a._m || {}; if (m.k === 'dup') { f[I.bDup] = 1; f[I.oAtk] = m.atk ? 1 : -1; } else if (m.k === 'buff') f[I.bSpB] = 1; else { f[I.bSpO] = 1; f[I.oAtk] = m.atk ? 1 : -1; } break; }
    case 'use': { const m = a._m || {}; f[I.bUse] = 1; if (m.needAtk) f[I.oAtk] = m.atk ? 1 : -1; break; }
    case 'eyeMove': case 'eyeDeploy': { const m = a._m || {}; f[I.bEye] = 1; f[I.nEye] = m.gain || 0; break; }
    default: break;
  }
  return f;
};
AI.score = function (S, p, a, W) { const f = AI.features(S, p, a); if (AI.opp.on) { const m = AI.opp.mods(S, p); if (m) for (const k in m) f[AI.idx[k]] *= m[k]; } let s = 0; for (let i = 0; i < f.length; i++) s += f[i] * W[i]; return { s, f }; };

/* ---------- decision ---------- */
AI.LEVELS = {
  1: { name: 'Fácil', tau: 1.3, rand: 0.28, look: 0, odds: false, noise: 1.5 },
  2: { name: 'Medio', tau: 0.45, rand: 0.04, look: 0, noise: 0.25 },
  3: { name: 'Difícil', tau: 0.12, rand: 0, look: 6, noise: 0 }
};
/* actions the human UI offers as buttons but CE.legal does not list: spells, items, Floating Eye, sacrifice. The AI weighs them like any other action. */
AI.extras = function (S, p, hasAtk) {
  const out = []; if (S.ph !== 'sq' || S.pend || S.turn !== p || S.cmb) return out;
  const N = Object.values(S.groups).find(g => g.owner === p && g.slot === 'N');
  for (const g of CE.playerGroups(S, p)) for (const u of g.cards) { const d = CE.def(S, u), n = d.name;
    if (d.kind === 'spell') {
      if (/^demonic duplication/i.test(n)) out.push({ a: 'cast', g: g.id, u, _m: { k: 'dup', atk: hasAtk } });
      else if (/^(curse of ancient|demon follower)/i.test(n)) out.push({ a: 'cast', g: g.id, u, _m: { k: 'buff' } });
      else if (/^(banishment|corrosive spray|sap strength|black death|freeze|mind control|override lord|chain lightning|peon mind)/i.test(n)) out.push({ a: 'cast', g: g.id, u, _m: { k: 'off', atk: hasAtk } });
    }
    if (/^(blood sloth|centipede whip|putrid essence|taker|brain sentry|insidious one|mind chanter|ogre lord)/i.test(n)) out.push({ a: 'use', g: g.id, u, _m: { atk: hasAtk } });
    else if (/^(cave serpent|blinding prism|idol of monster control)/i.test(n)) out.push({ a: 'use', g: g.id, u, _m: { needAtk: true, atk: hasAtk } });
    if (N && S.opts.adv && d.kind === 'creature' && d.cost && d.cost[0] + d.cost[1] + d.cost[2] > 0 && (g.id === N.id || (g.pos && N.pos && CE.isAdj(g.pos, N.pos)))) out.push({ a: 'sac', u });
  }
  const myNp = CE.necroPos(S, p) || S.map.pit; const foeN = Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.slot === 'N' && o.pos && CE.hasNecro(S, o)).sort((x, y) => CE.dist(x.pos, myNp) - CE.dist(y.pos, myNp))[0];
  if (foeN) {
    const best = cells => cells.slice().sort((x, y) => CE.dist(x, foeN.pos) - CE.dist(y, foeN.pos))[0];
    for (const e of (S.eyes || []).filter(e => e.owner === p && S.cards[e.u].eyeT !== S.turnNo)) { const c = best(CE.eyeCells(S, e.pos)); if (c) out.push({ a: 'eyeMove', e: e.id, to: c, _m: { gain: (CE.dist(e.pos, foeN.pos) - CE.dist(c, foeN.pos)) / 3 } }); }
    if (CE.freeSlots(S, p).length >= 2) for (const g of CE.playerGroups(S, p)) for (const u of g.cards) { if (!g.pos || !/^floating eye/i.test(CE.def(S, u).name) || S.cards[u].eyeT === S.turnNo) continue; const c = best(CE.eyeCells(S, g.pos)); if (c) out.push({ a: 'eyeDeploy', g: g.id, u, to: c, _m: { gain: (CE.dist(g.pos, foeN.pos) - CE.dist(c, foeN.pos)) / 3 } }); }
  }
  return out;
};
const clean = (a) => { if (!a || !a._m) return a; const c = Object.assign({}, a); delete c._m; return c; };
/* softmax / epsilon sampling shared by every decision; records what a policy-gradient step needs */
const sample = (sc, L, mem) => {
  let ci;
  if (L.rand && rnd() < L.rand) ci = Math.floor(rnd() * sc.length);
  else { const tau = Math.max(0.02, L.tau); let mx = -1e9; sc.forEach(x => { x.n = x.s + (L.noise ? (rnd() - 0.5) * L.noise : 0); mx = Math.max(mx, x.n); });
    const ex = sc.map(x => Math.exp((x.n - mx) / tau)); const Z_ = ex.reduce((s, y) => s + y, 0); sc.forEach((x, k) => x.pr = ex[k] / Z_);
    let r = rnd() * Z_; for (ci = 0; ci < ex.length; ci++) { r -= ex[ci]; if (r <= 0) break; } ci = Math.min(ci, sc.length - 1); }
  if (mem) { if (!sc[0].pr) { const e = sc.map(() => 1 / sc.length); sc.forEach((x, k) => x.pr = e[k]); } const expF = Z(); for (let k = 0; k < sc.length; k++) for (let i = 0; i < expF.length; i++) expF[i] += sc[k].pr * sc[k].f[i]; mem.push({ f: sc[ci].f, exp: expF }); }
  return ci;
};
/* generic optional decision of player q (a defender reacting to a human, an event choice…): options = [{ v: value returned, f: { featureName: number } }] */
AI.sess = null; AI.cur = null; AI.memHook = null;
const ctxFor = (S, q) => { if (AI.cur && AI.cur.p === q) return AI.cur; if (AI.sess) return { W: AI.sess.W[q] || AI.W, level: AI.sess.L[q] || 2, mem: AI.sess.mem[q] }; return { W: AI.W, level: (S.players[q] && S.players[q].level) || 2, mem: AI.memHook ? AI.memHook(q) : null }; };
AI.opt = function (S, q, options) {
  if (!options.length) return null; if (options.length === 1) return options[0].v;
  const c = ctxFor(S, q), L = AI.LEVELS[c.level || 2], W = c.W || AI.W;
  const sc = options.map(o => { const f = Z(); for (const k in o.f) if (AI.idx[k] != null) f[AI.idx[k]] = o.f[k]; let s = 0; for (let i = 0; i < f.length; i++) s += f[i] * W[i]; return { f, s }; });
  return options[sample(sc, L, c.mem)].v;
};
/* attribute chosen in a fight by an AI player: learned weight on the calculated chance of winning */
AI.optAttr = function (S, q, who, lg) {
  const vals = CE.attrValues(S, who, lg); if (!vals) return lg[0]; const att = who === 'att';
  return AI.opt(S, q, lg.map(i => ({ v: i, f: { cAttr: att ? vals[i] : 1 - vals[i] } })));
};
AI.pick = function (S, p, level, W, mem, excl) {
  W = W || AI.W; const L = AI.LEVELS[level || 2]; const legal = CE.legal(S);
  if (!legal.length) return null;
  // forced / trivial prompts
  if (legal.length === 1) return legal[0];
  const hasAtk = legal.some(a => a.a === 'attack');
  let cand = legal.concat(AI.extras(S, p, hasAtk));
  if (excl && excl.length) { const c2 = cand.filter(a => !excl.includes(JSON.stringify(clean(a)))); if (c2.length) cand = c2; }
  const sc = cand.map(a => AI.score(S, p, a, W));
  // hard: lookahead on top-K, then sample among them with the (small) temperature
  if (L.look && S.ph === 'sq') {
    const order = sc.map((x, i) => i).sort((a, b) => sc[b].s - sc[a].s).slice(0, L.look);
    const base = AI.value(S, p, W); const vs = order.map(i => { const a = cand[i]; if (a.a === 'end') return sc[i].s; let v = sc[i].s; try { const C = CE.clone(S); const err = CE.apply(C, clean(a)); if (!err) v += 0.6 * (AI.value(C, p, W) - base); else v -= 5; } catch (e) { v -= 5; } return v; });
    const sub = order.map((i, k) => ({ f: sc[i].f, s: vs[k] })); const k = sample(sub, L, mem);
    return clean(cand[order[k]]);
  }
  return clean(cand[sample(sc, L, mem)]);
};

/* run the AI for the current decision; returns the applied action (or null) */
AI._step = function (S, p, level, W, mem) {
  if (S.pend && S.pend.t === 'defbomb' && S.pend.who === p) {
    const g = S.groups[S.pend.tgtId]; const opts = [{ v: null, f: {} }].concat(g ? S.pend.bombs.map(u => ({ v: u, f: { bBomb: 1, gBomb: (CE.bombGain(S, p, g, u) - 2) / 2 } })) : []);
    const a = { a: 'defbomb', u: AI.opt(S, p, opts) }; CE.apply(S, a); return a; }
  const excl = [];
  for (let tries = 0; tries < 8; tries++) {
    const a = AI.pick(S, p, level, W, mem, excl); if (!a) { if (S.ph === 'adj' && !S.pend) { CE.advance(S); return { a: 'advance' }; } return null; }
    const err = CE.apply(S, a); if (!err) return a;
    excl.push(JSON.stringify(a));
    if (S.ph === 'adj') { // an impossible forced attack: exhaust the squad so we do not loop
      const g = S.groups[a.atk ? a.atk[0] : a.g]; if (g) CE.markActed(S, g);
    }
  }
  // fallback: end phase
  if (S.ph === 'sq' && !S.pend) { CE.apply(S, { a: 'end' }); return { a: 'end' }; }
  if (S.ph === 'adj') { CE.playerGroups(S, p).forEach(g => CE.markActed(S, g)); CE.advance(S); }
  return null;
};
AI.step = function (S, p, level, W, mem) { const prev = AI.cur; AI.cur = { p, W: W || AI.W, level: level || 2, mem }; try { return AI._step(S, p, level, W, mem); } finally { AI.cur = prev; } };
/* whose decision is it? (pending prompts may belong to the non-active player) */
AI.actor = (S) => S.pend ? S.pend.who : S.turn;

/* ---------- online learning (one-step policy gradient from the finished game) ---------- */
AI.learn = function (W, mem, reward, lr) {
  if (!mem.length) return W; lr = lr == null ? 0.02 : lr; const out = W.slice(); const n = mem.length;
  for (let i = 0; i < out.length; i++) { let g = 0; for (const m of mem) g += m.f[i] - m.exp[i]; out[i] += lr * reward * g / Math.sqrt(n); }
  return out;
};
/* ---------- self-play training inside the app: the AI plays itself, learns from each game (policy gradient for both seats) and only keeps the result if it beats the weights it started with ---------- */
AI.selfTrain = function (opts, onProg, onDone) {
  opts = opts || {}; const total = opts.games || 40, lr = opts.lr || 0.02; const base = AI.W.slice(); let W = base.slice(), best = base.slice(), bestScore = 0.5, n = 0, stop = false;
  const evalW = (w, k, off) => { let sc = 0; for (let i = 0; i < k; i++) { const seat = i % 2; const r = AI.playGame({ seed: 7000 + off + i, W0: seat ? base : w, W1: seat ? w : base, L0: 2, L1: 2 }); const o = r.S.over; sc += o && o.winner != null ? (o.winner === seat ? 1 : 0) : 0.5; } return sc / k; };
  const finish = () => {
    let final = base, score = 0.5, adopted = false;
    if (n >= 10) { const cand = best !== base ? best : W; const sc = evalW(cand, 24, 100); if (sc > 0.54) { final = cand; score = sc; adopted = true; } else score = sc; }
    if (adopted) { AI.W = final.slice(); AI.save(AI.W); }
    if (onDone) onDone({ games: n, adopted, score });
  };
  const step = () => {
    if (stop || n >= total) { finish(); return; }
    const r = AI.playGame({ seed: (Math.random() * 1e9) | 0, W0: W, W1: W, L0: 2, L1: 2 }); const o = r.S.over; const w = o && o.winner != null ? o.winner : -1;
    W = AI.learn(W, r.mems[0], w < 0 ? 0 : (w === 0 ? 1 : -1), lr); W = AI.learn(W, r.mems[1], w < 0 ? 0 : (w === 1 ? 1 : -1), lr); n++;
    if (n % 10 === 0) { const sc = evalW(W, 8, 0); if (sc >= bestScore) { bestScore = sc; best = W.slice(); } else if (sc < 0.3) W = (best !== base ? best : base).slice(); }
    if (onProg) onProg(n, total);
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
  return { stop: () => { stop = true; } };
};
AI.save = function (W) { try { localStorage.setItem('ce_ai_w2_' + (AI.PV || '0'), JSON.stringify(W)); } catch (e) { } };
AI.load = function () { try { const w = JSON.parse(localStorage.getItem('ce_ai_w2_' + (AI.PV || '0'))); if (Array.isArray(w) && w.length === AI.NAMES.length) { AI.W = w; return true; } } catch (e) { } return false; };
AI.reset = function () { try { localStorage.removeItem('ce_ai_w2_' + (AI.PV || '0')); } catch (e) { } AI.W = (AI.PRETRAINED || AI.DEFAULT).slice(); };

/* ---------- headless game (training / benchmarking) ---------- */
/* ---------- opponent model: the AI adapts to how its human rival plays ----------
   It watches the rival's actions (attacks, rushes toward the AI lair, spells/bombs, digging), keeps a per-game running profile
   blended with a profile saved per player name, and nudges feature weights: safer play and more defenders against an aggressor,
   more attacks against a passive rival, (measured in AI-vs-AI games; the spell/bomb 'do not clump' idea was dropped as it showed no gain). */
const OM = AI.opp = { on: false, name: null, rival: null, m: null, saved: null, cur: null };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const NEUTRAL = { atk: 0.25, rush: 0.15, magic: 0.08, dig: 0.1 };   // typical rates per turn measured in AI-vs-AI games
OM.key = (n) => 'ce_prof_' + String(n || '').toLowerCase().slice(0, 24);
OM.load = function (name) { try { const j = JSON.parse(localStorage.getItem(OM.key(name)) || 'null'); if (j && typeof j === 'object') return j; } catch (e) { } return null; };
OM.start = function (S, rivalIdx, name, on) {
  OM.on = !!on; OM.name = name; OM.rival = rivalIdx; OM.saved = OM.load(name); OM.m = { atk: 0, rush: 0, magic: 0, dig: 0, t: 0 }; OM.cur = { atk: 0, magic: 0, dig: 0 };
};
OM.peek = function (S, a) {
  if (!OM.on || !OM.m || S.turn !== OM.rival) return null; const r = { k: a.a };
  if (a.a === 'attack') { const tg = S.groups[a.tgt]; r.atk = (!tg || tg.owner >= 0) ? 1 : 0.3; if (a.kind === 'ranged') r.atk *= 0.7; }
  else if (a.a === 'use' || a.a === 'cast') r.magic = 1;
  else if (a.a === 'dig') r.dig = 1;
  else if (a.a === 'end') r.end = 1;
  return r;
};
OM.commit = function (S, r) {
  if (!r || !OM.on || !OM.m) return; const c = OM.cur;
  if (r.atk) c.atk += r.atk; if (r.magic) c.magic += r.magic; if (r.dig) c.dig += r.dig;
  if (!r.end) return;
  // end of the rival's turn: how close are his fighting squads to my lair?
  const cks = S.lair ? S.lair.filter((L, i) => i !== OM.rival && S.players[i].alive).map(L => L.crystal) : []; let near = 0;
  if (cks.length) { const ds = Object.values(S.groups).filter(g => g.owner === OM.rival && g.pos && g.slot !== 'N').flatMap(g => cks.map(ck => CE.dist(g.pos, ck))); if (ds.length) near = clamp01(1 - Math.min.apply(null, ds) / 14); }
  const al = OM.m.t < 3 ? 0.4 : 0.2; const m = OM.m;
  m.atk += (c.atk - m.atk) * al; m.magic += (c.magic - m.magic) * al; m.dig += (c.dig - m.dig) * al; m.rush += (near - m.rush) * al; m.t++;
  OM.cur = { atk: 0, magic: 0, dig: 0 };
};
OM.profile = function () {   // blended: this game's evidence over the saved profile (or a neutral prior)
  const m = OM.m; if (!m) return null; const pr = OM.saved || NEUTRAL; const w = m.t / (m.t + 5);
  const g = (k) => w * m[k] + (1 - w) * (pr[k] != null ? pr[k] : NEUTRAL[k]);
  return { atk: g('atk'), rush: g('rush'), magic: g('magic'), dig: g('dig'), t: m.t, known: !!OM.saved };
};
OM.mods = function (S, p) {
  if (!OM.on || !OM.m || p === OM.rival || (OM.m.t < 2 && !OM.saved)) return null; const P = OM.profile(); const out = {};
  const A = clamp01(P.atk / 0.5), R = P.rush;
  out.mvDanger = 1 + 0.9 * (A - 0.4);                               // aggressor: be warier of exposed squares; passive rival: take more risks
  if (A < 0.35) { const k = 1 + 0.5 * (0.35 - A) / 0.35; out.atkEV = k; out.atkNecro = k; out.flank = k; }   // passive rival: press the attack
  if (A > 0.6) { out.keepPow = 1 + 0.5 * (A - 0.6); }               // aggressor: hold cards/forces back for defence
  if (R > 0.3) { const k = 1 + 1.2 * (R - 0.3); out.invPow = k; out.mvHome = k; }        // his squads are near my lair: invoke defenders, keep the necromancer home
  if (OM.only) for (const k in out) if (!OM.only.includes(k)) delete out[k];   // test hook
  return out;
};
OM.finish = function (won) {   // merge this game's evidence into the saved profile
  if (!OM.on || !OM.m || OM.m.t < 3) return; const pr = OM.saved || null; const m = OM.m; const games = (pr ? pr.games || 0 : 0) + 1; const b = pr ? 0.35 : 1;
  const mix = (k) => b * m[k] + (1 - b) * (pr && pr[k] != null ? pr[k] : NEUTRAL[k]);
  const o = { games, atk: mix('atk'), rush: mix('rush'), magic: mix('magic'), dig: mix('dig') };
  try { localStorage.setItem(OM.key(OM.name), JSON.stringify(o)); } catch (e) { } OM.saved = o;
};
OM.forget = function (name) { try { localStorage.removeItem(OM.key(name)); } catch (e) { } OM.saved = null; };
OM.describe = function () {
  const P = OM.profile() || (OM.saved ? Object.assign({ t: 0, known: true }, OM.saved) : null); if (!P) return 'Aún no te conozco: observaré cómo juegas.';
  const out = []; const A = P.atk;
  out.push(P.atk > 0.4 ? 'agresivo (atacas mucho)' : P.atk < 0.15 ? 'prudente (atacas poco)' : 'equilibrado en ataque');
  if (P.rush > 0.35) out.push('presionas mi guarida'); if (P.magic > 0.15) out.push('usas hechizos y objetos a menudo'); if (P.dig > 0.4) out.push('excavas mucho');
  return 'Tu estilo: ' + out.join(', ') + '.';
};

AI.playGame = function (opts) {
  opts = opts || {}; const np = opts.np || 2; const S = CE.newGame({ seed: opts.seed, players: Array.from({ length: np }, (_, i) => ({ name: 'ABCD'[i], ai: true })), adv: true, prot: true, bd: true });
  const Ws = Array.from({ length: np }, (_, i) => opts['W' + i] || AI.W), Ls = Array.from({ length: np }, (_, i) => opts['L' + i] || 2); const mems = Array.from({ length: np }, () => []);
  AI.sess = { W: Ws, L: Ls, mem: mems };
  let n = 0, tk = 0, lastTurn = -1, per = 0;
  while (!S.over && n < (opts.max || 1500)) {
    if (S.turnNo !== lastTurn) { lastTurn = S.turnNo; per = 0; } per++;
    const p = AI.actor(S); let a;
    if (per > 70 && S.ph === 'sq' && !S.pend) { CE.apply(S, { a: 'end' }); n++; continue; }
    a = AI.step(S, p, Ls[p], Ws[p], mems[p]); n++;
    if (!a) break;
  }
  AI.sess = null;
  return { S, mems, n };
};
})(typeof window !== 'undefined' ? window : globalThis);
