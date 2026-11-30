/* Cave Evil digital – core: namespace, hex maths, RNG, card definitions, effect parsing */
(function (root) {
'use strict';
const CE = root.CE = root.CE || {};
const A = ['st', 'sp', 'dd', 'bt', 'ar', 'wp'];            // attribute ring order (adjacent in the hexagon)
const ANAME = { st: 'Fuerza', sp: 'Especial', dd: 'Esquiva', bt: 'Sed de sangre', ar: 'Armadura', wp: 'Arma' };
const WORD = { strength: 'st', special: 'sp', dodge: 'dd', bloodthirst: 'bt', armor: 'ar', armour: 'ar', weapon: 'wp' };
CE.A = A; CE.ANAME = ANAME;

/* ---------- hex maths (axial, pointy-top) ---------- */
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
CE.DIRS = DIRS;
CE.key = (q, r) => q + ',' + r;
CE.pk = (k) => { const i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; };
CE.nb = (k) => { const [q, r] = CE.pk(k); return DIRS.map(d => (q + d[0]) + ',' + (r + d[1])); };
CE.add = (k, d) => { const [q, r] = CE.pk(k); return (q + d[0]) + ',' + (r + d[1]); };
CE.dist = (a, b) => { const [q1, r1] = CE.pk(a), [q2, r2] = CE.pk(b); const dq = q1 - q2, dr = r1 - r2; return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)); };
CE.isAdj = (a, b) => CE.dist(a, b) === 1;
CE.px = (k, s) => { const [q, r] = CE.pk(k); return [s * Math.sqrt(3) * (q + r / 2), s * 1.5 * r]; };
CE.rotHex = (q, r, n) => { for (let i = 0; i < (n % 6 + 6) % 6; i++) { const nq = -r, nr = q + r; q = nq; r = nr; } return [q, r]; };  // 60° rotation
CE.mirHex = (q, r) => [q + r, -r];
CE.line = (a, b) => { const n = CE.dist(a, b); const [q1, r1] = CE.pk(a), [q2, r2] = CE.pk(b); const out = []; for (let i = 0; i <= n; i++) { const t = n === 0 ? 0 : i / n; let fq = q1 + (q2 - q1) * t + 1e-6, fr = r1 + (r2 - r1) * t + 1e-6, fs = -fq - fr; let rq = Math.round(fq), rr = Math.round(fr), rs = Math.round(fs); const dq = Math.abs(rq - fq), dr = Math.abs(rr - fr), ds = Math.abs(rs - fs); if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs; out.push(rq + ',' + rr); } return out; };
CE.ring = (c, n) => { if (n === 0) return [c]; const out = []; let [q, r] = CE.pk(c); q += DIRS[4][0] * n; r += DIRS[4][1] * n; for (let d = 0; d < 6; d++) for (let i = 0; i < n; i++) { out.push(q + ',' + r); q += DIRS[d][0]; r += DIRS[d][1]; } return out; };
CE.disc = (c, n) => { let o = []; for (let i = 0; i <= n; i++) o = o.concat(CE.ring(c, i)); return o; };

/* tile shapes (axial offsets) – derived from the module tile images */
CE.TILES = {
  tunnel: { n: 'Túnel', c: [[0, 0], [1, 0], [2, 0]] },
  alcove: { n: 'Alcoba', c: [[0, 0], [1, 0], [0, 1]] },
  crook: { n: 'Pasillo torcido', c: [[0, 0], [0, 1], [-1, 2]], chiral: true },
  antechamber: { n: 'Antecámara', c: [[0, 0], [-1, 1], [0, 1], [-1, 2]] },
  greathall: { n: 'Gran Sala', c: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]] },
  throneroom: { n: 'Sala del Trono', c: [[0, 0], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]], pit: [0, 0] },
  shrine: { n: 'Santuario', c: [[0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [1, 2]], pit: [1, 1], big: true },
  temple: { n: 'Templo', c: [[0, 0], [1, 0], [2, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [-1, 2], [0, 2], [1, 2]], pit: [0, 1], big: true },
  single: { n: 'Casilla', c: [[0, 0]] },
};

/* Lair tile (from the module image): 10 interior hexes, opening on the +q side (exterior spaces op), hall end touches en, Chthonic Crystal at cr */
CE.LAIR = { c: [[0,0],[1,0],[-1,1],[0,1],[1,1],[-1,2],[0,2],[1,2],[-1,3],[0,3]], op: [[2,-1],[2,0],[2,1],[2,2]], en: [[2,0],[2,1]], cr: [-1,3] };

/* ---------- RNG (mulberry32) ---------- */
CE.rnd = (S, n) => { S.rng = (S.rng + 0x6D2B79F5) >>> 0; let t = S.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return 1 + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); };
CE.rf = (S) => CE.rnd(S, 1e6) / 1e6;
CE.shuffle = (S, a) => { for (let i = a.length - 1; i > 0; i--) { const j = CE.rnd(S, i + 1) - 1;[a[i], a[j]] = [a[j], a[i]]; } return a; };
CE.d = (S, n) => CE.rnd(S, n);

/* ---------- card definitions ---------- */
CE.DEFS = {};
const SZ = { S: 1, M: 2, L: 3, T: 0 };
CE.SZ = SZ;
function attrList(t) { const m = t.toLowerCase().match(/strength|special|dodge|bloodthirst|armou?r|weapon/g) || []; return m.map(w => WORD[w]); }
function parseFx(d) {
  const t = (d.text || '').replace(/\s+/g, ' ').trim();
  const fx = { bonus: {}, pen: {}, flags: {}, impl: 0 };
  const sentences = t.split(/(?<=[.!])\s+/);
  const allN = /all (?:its |their )?attributes/i;
  for (const s of sentences) {
    if (/\bif (?:it is |the \w+ is |\w+ is )?(?:killed|defeated)|\bwhen killed/i.test(s)) continue;   // death effects are applied when the creature dies (combat.js DEATHFX), never as a live modifier
    if (/\bif using ranged/i.test(s)) { const rm = s.match(/([+\-−])\s?(\d+)\s+(strength|special|dodge|bloodthirst|armou?r|weapon)/i); if (rm) fx.rangedBonus = { [WORD[rm[3].toLowerCase()]]: (rm[1] === '+' ? 1 : -1) * +rm[2] }; continue; }   // e.g. Leech: +4 special only on its Ranged attack
    if (/poison one opponent creature/i.test(s)) { fx.poison = { sp: -6, dd: -6 }; continue; }   // Horned Syphonous: poisons ONE enemy creature (chosen at the start of the combat)
    const foes = /opponent|enemy|enemies|attacker/i.test(s);
    const re = /([+\-−])\s?(\d+)\s+(?:to\s+)?(?:(?:opponent|enemy|opponents'?|opponent's)\s+)?(strength|special|dodge|bloodthirst|armou?r|weapon|all attributes)/gi;
    let m, found = false;
    while ((m = re.exec(s))) { found = true; const v = (m[1] === '+' ? 1 : -1) * (+m[2]); const at = m[3].toLowerCase(); const arr = at.startsWith('all') ? A : [WORD[at]]; for (const a of arr) { if (foes && v < 0 || /enemy|opponent/i.test(s.slice(Math.max(0, m.index - 22), m.index + 30)) && v < 0) { fx.pen[a] = (fx.pen[a] || 0) + v; } else if (foes && v > 0 && /enemy|opponent/i.test(s) && /gain/i.test(s)) { fx.bonus[a] = (fx.bonus[a] || 0) + v; } else fx.bonus[a] = (fx.bonus[a] || 0) + v; } }
    // "-3 special and bloodthirst" / "Enemy -3 weapon and armor": subsequent attrs in the list share the value
    if (foes && !found) { const mm = s.match(/([+\-−])\s?(\d+)/); if (mm) { const v = (mm[1] === '+' ? 1 : -1) * (+mm[2]); for (const a of attrList(s)) fx.pen[a] = (fx.pen[a] || 0) + v; } }
    else if (foes && found) { const mm = s.match(/([+\-−])\s?(\d+)\s+[^.]*?(strength|special|dodge|bloodthirst|armou?r|weapon)\s*(?:,|and)\s*((?:[a-z]+(?:\s*,\s*|\s+and\s+)?)+)/i); if (mm && /enemy|opponent/i.test(s)) { for (const a of attrList(mm[0])) if (!fx.pen[a] && fx.bonus[a] === undefined) fx.pen[a] = (+(mm[1] === '+' ? 1 : -1)) * (+mm[2]); } }
  }
  if (/halves opponent dodge/i.test(t)) fx.flags.halfDodge = 1;
  if (/(always )?attacks first/i.test(t)) fx.flags.first = 1;
  if (/automatically wins weapon/i.test(t)) fx.flags.autoWin = 'wp';
  if (/does not get to roll dice/i.test(t)) fx.flags.noRoll = 1;
  if (/can't be flanked|cannot be flanked/i.test(t)) fx.flags.noFlank = 1;
  if (/immune to ranged/i.test(t)) fx.flags.immRanged = 1;
  if (/immune to spells/i.test(t)) fx.flags.immSpell = 1;
  if (/ignore effect/i.test(t) && /item or spell/i.test(t)) fx.flags.immItemSpell = 1;
  if (/can't be attacked by a single squad/i.test(t)) fx.flags.noSingle = 1;
  const rg = t.match(/(?:ranged?|range)[^.]*?(\d+)\s*spaces?/i) || t.match(/up to (\d+) spaces? away/i) || t.match(/range (?:of )?(\d+)/i);
  if (/rang/i.test(t) && rg && !/spell:|chain lightning|black death|corrosive/i.test(t) && (d.kind === 'creature' || d.kind === 'item')) { fx.ranged = { range: +rg[1], begin: /begin (?:with )?(?:the )?(weapon|special)/i.test(t) ? WORD[t.match(/begin (?:with )?(?:the )?(weapon|special)/i)[1].toLowerCase()] : null, los: !/no line of sight/i.test(t) }; }
  const mv = t.match(/\+(\d) Movement/i); if (mv) fx.mv = +mv[1];
  if (/movement rate is halved/i.test(t)) fx.mvHalf = 1;
  return fx;
}
CE.parseFx = parseFx;

CE.loadData = function (D) {
  D = D || root.CE_DATA; const DEFS = CE.DEFS = {};
  const reg = (d) => { DEFS[d.id] = d; d.fx = parseFx(d); d.cost = d.cost || [0, 0, 0]; return d; };
  D.conj.forEach(d => { d.img = 'c/' + d.id; reg(d); });
  D.necro.forEach(d => { d.img = 'c/' + d.id; d.deck = d.deck || 'n'; reg(d); });
  D.prot.forEach(d => { d.img = 'c/' + d.id; d.a = d.a || [10, 10, 10, 10, 10, 10]; reg(d); });
  D.aw.forEach(d => { d.img = 'c/' + d.id; reg(d); });
  D.exc.forEach(d => { d.img = 'c/' + d.id; DEFS[d.id] = d; });
  CE.EXC = D.exc.map(d => d.id); CE.CONJ = { b: [], c: [], s: [], a: [] };
  D.conj.forEach(d => CE.CONJ[d.deck].push(d.id));
  CE.NECRO = D.necro.filter(d => d.kind === 'necro' && !d.mini).map(d => d.id);
  CE.MINI = D.necro.filter(d => d.mini).map(d => d.id);
  CE.MONK = D.necro.filter(d => d.kind === 'creature').map(d => d.id);
  CE.PROT = D.prot.map(d => d.id);
  CE.AW = D.aw.map(d => ({ id: d.id, name: d.name }));
  // implementation tiers shown in the UI
  CE.fxImpl && Object.keys(DEFS).forEach(id => { const d = DEFS[id]; if (d.deck) d.impl = CE.fxImpl(d); });
};

/* ---------- state helpers ---------- */
CE.card = (S, u) => S.cards[u];
CE.def = (S, u) => CE.DEFS[S.cards[u].def];
CE.mk = (S, defId) => { const u = ++S.uid; S.cards[u] = { uid: u, def: defId, pm: null, att: [], mvm: 0 }; return u; };
CE.G = (S, id) => S.groups[id];
CE.newGroup = (S, o) => { const id = ++S.gid; const g = S.groups[id] = Object.assign({ id, owner: -1, slot: null, pos: null, cards: [], res: [0, 0, 0], dig: null, wm: null }, o); return id; };
CE.groupsAt = (S, k) => Object.values(S.groups).filter(g => g.pos === k);
CE.playerGroups = (S, p) => Object.values(S.groups).filter(g => g.owner === p);
CE.slotsUsed = (S, p) => CE.playerGroups(S, p).map(g => g.slot);
CE.creatures = (S, g) => g.cards.filter(u => { const k = CE.def(S, u).kind; return k === 'creature' || k === 'necro' || k === 'protector'; });
CE.isCreature = (S, u) => { const k = CE.def(S, u).kind; return k === 'creature' || k === 'necro' || k === 'protector'; };
CE.items = (S, g) => g.cards.filter(u => { const k = CE.def(S, u).kind; return k === 'item' || k === 'spell' || k === 'trinket'; });
CE.hasNecro = (S, g) => g.cards.some(u => CE.def(S, u).kind === 'necro');
CE.log = (S, msg, extra) => { (S.log = S.log || []).push(Object.assign({ t: S.turnNo, p: S.turn, m: msg }, extra || {})); if (S.log.length > 3000) S.log.splice(0, S.log.length - 3000); };
CE.ev = (S, e) => { (S.fx = S.fx || []).push(e); };    // animation / shading events consumed by UI
CE.clone = (S) => JSON.parse(JSON.stringify(S));

CE.baseAttr = (S, u, i) => { const c = S.cards[u], d = CE.DEFS[c.def]; return (d.a ? d.a[i] : 0) + (c.pm ? c.pm[i] : 0); };
CE.moveRate = (S, u) => { const c = S.cards[u], d = CE.DEFS[c.def]; return Math.max(0, (d.move || 0) + (c.mvm || 0)); };
CE.excSpeed = (S, u) => CE.DEFS[S.cards[u].def].exc || 0;
CE.w = (S, u) => SZ[CE.DEFS[S.cards[u].def].size || 'S'] || 0;
CE.cap = (S, u) => CE.DEFS[S.cards[u].def].carry || 0;

/* squad capacity (basic 3 + special-ability bonuses) */
CE.capacity = function (S, cards) {
  const cr = cards.filter(u => CE.isCreature(S, u)); const nm = cr.map(u => CE.def(S, u).name.toLowerCase());
  if (cr.length && cr.every(u => /shoddy abomination/.test(CE.def(S, u).name.toLowerCase()))) return 99;
  let bonus = 0; const has = (re) => nm.some(n => re.test(n));
  const cnt = (re) => nm.filter(n => re.test(n)).length;
  if (has(/^blood boss/) || has(/^ghoul$/) || has(/^corbar/)) bonus = Math.max(bonus, 1);
  if (has(/caveling commander/) && has(/^(caveling|dark hunter|ratman)/)) bonus = Math.max(bonus, 1);
  if (has(/horned hunched one|hunched hulk/)) bonus = Math.max(bonus, 2);
  if (has(/necro ?giant/) && has(/necromonk/)) bonus = Math.max(bonus, 1);
  if (cnt(/ogre/) >= 2) bonus = Math.max(bonus, 1);
  if (cnt(/hellion/) >= 2 && cr.every(u => /hellion/i.test(CE.def(S, u).name))) bonus = Math.max(bonus, 1);   // Horned Hellion / Hollower: two form one squad
  const wag = cards.filter(u => /bone wagon/i.test(CE.def(S, u).name)).length; bonus += 2 * wag;
  return 3 + bonus;
};
CE.isNecroCard = (S, u) => { const d = CE.def(S, u); return !!(d && (d.kind === 'necro' || /necromancer/i.test(d.name) || (d.species || []).includes('Necromancer'))); };
CE.fits = (S, cards) => { const wsum = cards.reduce((s, u) => s + (CE.isCreature(S, u) ? CE.w(S, u) : 0), 0); return wsum <= CE.capacity(S, cards); };
CE.fitsCreatures = (S, cards, extra) => CE.fits(S, cards.concat(extra));
})(typeof window !== 'undefined' ? window : globalThis);
