/* Cave Evil digital – combat, ranged, flank, hire, subdue, death (rules p.16-22) */
(function (root) {
'use strict';
const CE = root.CE;
const { key, nb, dist, A } = CE;
const nm = (S, u) => CE.def(S, u).name.toLowerCase();

/* ---------- combat sides ---------- */
CE.mkSide = function (S, groups, role, opt) {
  opt = opt || {};
  const gs = groups.filter(Boolean); let cr = [], its = [];
  gs.forEach(g => { cr = cr.concat(CE.creatures(S, g)); its = its.concat(CE.items(S, g)); if (g.owner < 0) { const f = S.floor[g.pos]; if (f) its = its.concat(f.cards); } });
  if (opt.only) cr = cr.filter(u => opt.only.includes(u));
  const owner = gs.length ? gs[0].owner : -1;
  return { groups: gs.map(g => g.id), cr, its, role, owner, res: gs.reduce((a, g) => [a[0] + g.res[0], a[1] + g.res[1], a[2] + g.res[2]], [0, 0, 0]), fixed: opt.fixed || null, tmp: {}, spent: 0, autoWin: null, sabre: (() => { for (const g of gs) { const u = g.cards.find(x => /^floating sabre/i.test(CE.def(S, x).name)); if (u) return u; } return 0; })(), burn: (() => { for (const g of gs) { const u = g.cards.find(x => /^brain burn/i.test(CE.def(S, x).name)); if (u) return u; } return 0; })(), astral: !!opt.astral, imm: false };
};
const usable = (S, u, side) => {
  const d = CE.def(S, u); if (d.kind === 'spell') return false;
  if (/only large or medium|only medium and large/i.test(d.text) && !side.cr.some(c => /^[LM]$/.test(CE.def(S, c).size))) return false;
  if (/only necromancer/i.test(d.text) && !side.cr.some(c => CE.def(S, c).kind === 'necro')) return false;
  if (/only a large/i.test(d.text) && !side.cr.some(c => CE.def(S, c).size === 'L')) return false;
  if (/only medium and large may (wear|carry)/i.test(d.text) && !side.cr.some(c => /^[LM]$/.test(CE.def(S, c).size))) return false;
  const icons = d.icons || []; if (icons.includes('discard_after_use') || icons.includes('pay_to_use')) return false;
  if (/destroy|explod|bomb|moving item|invoke|excavat|instant|draw card|controls?|control any|reflects|collapse|use for/i.test(d.text) && d.kind === 'item' && !Object.keys(d.fx.bonus).length) return false;
  return true;
};
CE.sideItems = (S, side) => side.its.filter(u => usable(S, u, side));
CE.sideFlags = function (S, side) {
  const f = {}; for (const u of side.cr.concat(CE.sideItems(S, side))) { const x = CE.def(S, u).fx.flags; for (const k in x) f[k] = x[k]; }
  if (side.groups.length && side.cr.some(u => CE.def(S, u).kind === 'necro') && false) f.x = 1;
  return f;
};

/* effective value for one side for attribute index i */
CE.sideAttr = function (S, side, foe, i, role) {
  if (side.fixed) return side.fixed[i] + (side.extra ? side.extra[i] : 0);
  const a = A[i]; let total = 0; const foeCr = foe ? foe.cr : []; const foeIt = foe ? CE.sideItems(S, foe) : [];
  const myFlags = side.imm ? {} : {}; const foeImmune = foe && CE.sideItems(S, side).concat(side.cr).some(u => CE.def(S, u).fx.flags.immItemSpell);
  // enemy per-creature penalties
  let pen = 0; const foeSrc = foeCr.concat(foe ? CE.sideItems(S, foe) : []);
  const hbit = side.cr.some(u => /^hellbitch/i.test(nm(S, u)));
  for (const u of foeSrc) { const d = CE.def(S, u); const p = d.fx.pen[a]; if (p) { if (hbit && d.kind === 'creature' && d.size === 'S' && !CE.isNecroCard(S, u)) continue;   /* Hellbitch: immune to Small enemy abilities except Necromancers */ if (/if defending/i.test(d.text) && foe.role !== 'def') continue; if (/if attacking|when attacking|as an attacker/i.test(d.text) && foe.role !== 'att') continue; if (d.kind !== 'creature' && d.kind !== 'protector' && foeImmune) continue; pen += p; } }
  const halfDd = a === 'dd' && foeCr.some(u => CE.def(S, u).fx.flags.halfDodge);
  const bindName = (u) => nm(S, u);
  const vsDracor = foeCr.some(u => /^dracor/.test(bindName(u)));
  const fCount = (re) => side.cr.filter(u => re.test(bindName(u))).length;
  side.cr.forEach(u => {
    let v = CE.baseAttr(S, u, i); const c = S.cards[u];
    if (c.tm && c.tm[i]) v += c.tm[i];
    if (c.dup) v *= 2;
    v += pen;
    if (side.pz && side.pz.u === u && side.pz.pen[a]) v += side.pz.pen[a];
    if (side.tmpPen && side.tmpPen[u]) v += side.tmpPen[u][i] || 0;
    if (halfDd) v = Math.floor(v / 2);
    if (c.bd > 0) v -= 5;
    if (a === 'st' && c.sap > 0) v = 1;
    const n = bindName(u);
    if (a === 'wp' && /hellion/.test(n) && side.groups.length > 1 && side.owner >= 0) { const hg = side.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(u)); if (hg && hg.pos && Object.values(S.groups).some(o => o.owner === side.owner && o.id !== hg.id && o.pos && dist(o.pos, hg.pos) === 1 && o.cards.some(x => /^hellion lord/i.test(CE.def(S, x).name)))) v += 5; }   // Hellion Lord: +5 weapon to adjacent flanking Hellions (even if the Lord fights elsewhere)
    if (/undead dragon/.test(n) && vsDracor) v += 2;
    if (/necro priest/.test(n)) v += Math.max(0, side.cr.filter(x => x !== u && (CE.def(S, x).species || []).some(s => /necro/i.test(s))).length);
    if (S.cmb && S.cmb.kind === 'ranged' && side.role === 'att') { const rb = CE.def(S, u).fx.rangedBonus; if (rb && rb[a]) v += rb[a]; }
    total += Math.max(0, v);
  });
  // items / trinkets / abilities (once per card)
  const itemSrc = CE.sideItems(S, side).filter(u => CE.def(S, u).kind !== 'spell');
  for (const u of itemSrc) { const b = CE.def(S, u).fx.bonus[a]; if (b) total += b; }
  for (const u of side.cr) { const d = CE.def(S, u); const b = d.fx.bonus[a]; if (b && d.kind === 'creature' && /^combat:|^ability:/i.test(d.text) && !/enemy|opponent/i.test(d.text) && !/each|adjacent|if /i.test(d.text)) total += b; }
  // armorer: +3 armor to adjacent friendly squads (incl. own) – counted once per armorer
  if (a === 'ar') { const arm = side.cr.filter(u => /^armorer/.test(bindName(u))).length; total += 3 * arm; }
  if (side.extra) total += side.extra[i] || 0;
  return Math.max(0, total);
};
/* gore boosts (Murder Giant, Bleeding Beast) – decided at roll time */
CE.spendBoost = function (S, side, i) {
  let add = 0; const a = A[i];
  for (const u of side.cr) { const n = nm(S, u); if (/murder giant/.test(n) && a === 'sp') { while (side.res[1] > 0 && side.spent < 3) { side.res[1]--; side.spent++; add += 3; } } else if (/bleding beast|bleeding beast/.test(n)) { while (side.res[1] >= 3 && side.spent < 3) { side.res[1] -= 3; side.spent++; add += 5; } } }
  return add;
};

/* ---------- fight state machine ---------- */
CE.startFight = function (S, o) {
  // o: {att: side, def: side, kind: 'combat'|'ranged'|'subdue'|'crystal'|'hire', actor: player, target: ..., ctx}
  if (o.kind === 'combat' && o.att.groups.length === 1 && o.def.groups.length === 1 && CE.AI && CE.AI.sidesOdds) {   // Mystic Flare: when defending, before combat move 1 space adjacent to the attacker and become the attacker; each additional use costs 2 Flame
    const dg0 = S.groups[o.def.groups[0]], ag0 = S.groups[o.att.groups[0]]; const fl = dg0 && ag0 && CE.items(S, dg0).find(u => /^mystic flare/i.test(CE.def(S, u).name));
    if (fl != null && dg0.owner >= 0 && CE.creatures(S, dg0).length && !dg0.trapped) {
      const used = S.cards[fl].flareT === S.turnNo; const canPay = !used || dg0.res[2] >= 2;
      const spots = canPay ? CE.nb(dg0.pos).filter(k => CE.isAdj(k, ag0.pos) && S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && S.map.h[k].lair == null && S.map.h[k].crystal == null && !CE.groupsAt(S, k).length) : [];
      if (spots.length) { const swA = CE.mkSide(S, [dg0], 'att'), swD = CE.mkSide(S, [ag0], 'def');
        let now = 0, sw = 0; try { now = CE.AI.sidesOdds(S, o.att, o.def); sw = CE.AI.sidesOdds(S, swA, swD); } catch (e) { }
        if (sw > now + 0.05) { if (used) dg0.res[2] -= 2; S.cards[fl].flareT = S.turnNo; const from = dg0.pos; dg0.pos = spots[0]; if (CE.pickupAt) CE.pickupAt(S, dg0, spots[0]); o.att = CE.mkSide(S, [dg0], 'att'); o.def = CE.mkSide(S, [ag0], 'def'); o.actor = dg0.owner;
          CE.ev(S, { t: 'move', g: dg0.id, from, to: spots[0], path: [from, spots[0]], p: dg0.owner }); CE.log(S, 'Mystic Flare: ' + S.players[dg0.owner].name + ' se adelanta una casilla y pasa a ser el atacante' + (used ? ' (usa 2 Llama).' : '.'), { shade: [from, spots[0]] }); } } } }
  [[o.att, o.def], [o.def, o.att]].forEach(([me, foe]) => {   // Insanity Demon / Demoness: before the fight the enemy creatures fight each other
    const dem = me.cr.find(u => /^insanity demon/i.test(nm(S, u))); if (dem == null || foe.cr.length < 2 || o.kind === 'crystal') return; if (foe.cr.some(u => /^cavelings?$/i.test(nm(S, u)))) return;   /* FAQ: a Caveling avoids in-squad fighting and is immune to Insanity Demons */ const one = /^insanity demon$/i.test(nm(S, dem)); const val = u => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, u, i), 0);
    const gOf = u => foe.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(u)); let pool = foe.cr.slice().sort((x, y) => val(y) - val(x)); const survivors = []; const dead = [];
    while (pool.length > 1) { const x = pool.shift(), y = pool.shift(); const sx = CE.mkSide(S, [gOf(x)], 'att', { only: [x] }), sy = CE.mkSide(S, [gOf(y)], 'def', { only: [y] }); sx.its = []; sy.its = [];
      const won = CE.autoFight(S, null, sx, sy); const w = won ? x : y, l = won ? y : x; dead.push(l); survivors.push(w); if (one) { pool.push(w); pool.sort((p1, p2) => val(p2) - val(p1)); survivors.pop(); } }
    if (pool.length) survivors.push(pool[0]);
    CE.log(S, (one ? 'Insanity Demon' : 'Insanity Demoness') + ' enloquece a la escuadra: ' + dead.length + ' criatura(s) mueren en la pelea interna.');
    if (dead.length) { const hit = dead.map(u => [gOf(u), u]).filter(x => x[0]); CE.killCreatures(S, hit, me.owner >= 0 ? me.owner : null); }
    foe.cr = one ? pool.slice() : survivors; foe.groups = foe.groups.filter(id => S.groups[id]); });
  const astral = [];   // Astral Worm: before any attack it fights ONLY with special against one enemy creature (not a Necromancer); if it wins that creature joins the Worm's side for this combat and then dies
  [[o.att, o.def], [o.def, o.att]].forEach(([me, foe]) => {
    const wm = me.cr.find(u => /^astral worm/i.test(nm(S, u))); if (wm == null || o.kind === 'crystal' || me.owner == null) return;
    const gOf = (sd, u) => sd.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(u)); const wg = gOf(me, wm); if (!wg) return;
    const cand = foe.cr.filter(u => CE.def(S, u).kind === 'creature'); if (!cand.length) return;
    const tg = cand.slice().sort((x, y) => CE.baseAttr(S, x, 1) - CE.baseAttr(S, y, 1))[0]; const tgg = gOf(foe, tg); if (!tgg) return;   // the Worm's owner picks the creature it matches up best against: the one with the lowest special
    const sx = CE.mkSide(S, [wg], 'att', { only: [wm] }), sy = CE.mkSide(S, [tgg], 'def', { only: [tg] }); sx.its = []; sy.its = []; let w = 0, l = 0, guard = 0;
    while (w < 2 && l < 2 && guard++ < 12) { let ra = CE.d(S, 12), rd = CE.d(S, 12), tries = 0; const ta = CE.sideAttr(S, sx, sy, 1, 'att'), td = CE.sideAttr(S, sy, sx, 1, 'def'); while (ta + ra === td + rd && tries++ < 20) { ra = CE.d(S, 12); rd = CE.d(S, 12); } if (ta + ra > td + rd) w++; else l++; }
    if (w >= 2) { foe.cr = foe.cr.filter(u => u !== tg); me.cr.push(tg); astral.push(tg); CE.log(S, 'Astral Worm vence a ' + CE.def(S, tg).name + ' con su Especial: ahora pelea a su lado y morirá al acabar el combate.', { shade: [wg.pos, tgg.pos] }); }
    else CE.log(S, 'Astral Worm pierde su duelo de Especial contra ' + CE.def(S, tg).name + '.', { shade: [wg.pos, tgg.pos] }); });
  [[o.att, o.def], [o.def, o.att]].forEach(([me, foe]) => {   // Horned Syphonous poisons the enemy creature that suffers most from -6 special and dodge
    const sy = me.cr.find(u => CE.def(S, u).fx.poison); if (sy == null || !foe.cr.length || o.kind === 'crystal') return; const pz = CE.def(S, sy).fx.poison;
    const tg = foe.cr.slice().sort((x, y) => (CE.baseAttr(S, y, 1) + CE.baseAttr(S, y, 2)) - (CE.baseAttr(S, x, 1) + CE.baseAttr(S, x, 2)))[0]; foe.pz = { u: tg, by: sy, pen: pz }; CE.log(S, CE.def(S, sy).name + ' envenena a ' + CE.def(S, tg).name + ': -6 Especial y Esquiva.'); });
  const cmb = S.cmb = { att: o.att, def: o.def, kind: o.kind, actor: o.actor, round: 0, attrs: [], wins: [0, 0], log: [], target: o.target || null, done: false, nofirst: !!o.nofirst, ranged: !!o.ranged, rangedBegin: o.rangedBegin, defRanged: o.defRanged, auto: !!o.auto, autoLoseAtt: false, part: !!o.chain, pre: o.pre || null, after: o.after || null, astral };
  if (astral.length) { if (!cmb.def.cr.length) cmb.instant = 'att'; else if (!cmb.att.cr.length) cmb.instant = 'def'; }
  [cmb.att, cmb.def].forEach(sd => { if (sd.owner == null || sd.owner < 0 && !sd.cr.length) return;   // Maw of Transcendence eats Small / Medium creatures of adjacent enemy squads that are not in this fight
    sd.cr.filter(u => /^maw of transcendence/i.test(nm(S, u))).forEach(mu => { const mg = sd.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(mu)); if (!mg) return; const hit = []; let flame = 0;   // FAQ: the Maw must be adjacent to the opposing squad; it eats ALL Small/Medium (not Necromancers), also in the squad it is fighting
      Object.values(S.groups).forEach(o => { if (!o.pos || o.owner === mg.owner || o.inert || o.beast || o.prot || !CE.isAdj(o.pos, mg.pos)) return; CE.creatures(S, o).forEach(u => { const d = CE.def(S, u); if (d.kind !== 'necro' && /^[SM]$/.test(d.size)) { hit.push([o, u]); flame += (d.cost || [0, 0, 0])[2] || 0; } }); });
      if (hit.length) { CE.log(S, 'Maw of Transcendence devora ' + hit.length + ' criatura(s) y gana ' + flame + ' Llama.', { shade: [mg.pos] }); const eaten = new Set(hit.map(x => x[1])); CE.killCreatures(S, hit, mg.owner >= 0 ? mg.owner : null); mg.res[2] += flame; cmb.att.cr = cmb.att.cr.filter(u => !eaten.has(u)); cmb.def.cr = cmb.def.cr.filter(u => !eaten.has(u));
        if (!cmb.att.cr.length || !cmb.def.cr.length) cmb.instant = cmb.att.cr.length ? 'att' : 'def'; } }); });
  [[cmb.att, cmb.def], [cmb.def, cmb.att]].forEach(([me, foe]) => {   // Cutter: one Small creature of the opposing side must retreat from its squad before the fight
    if (!me.cr.some(u => /^cutter$/i.test(nm(S, u))) || foe.owner < 0 && !foe.groups.length) return;
    if (foe.cr.some(u => /^cavelings?$/i.test(nm(S, u)))) return;   // Caveling: Unify! the squad cannot be broken by an enemy ability
    const small = foe.cr.find(u => CE.def(S, u).size === 'S' && CE.def(S, u).kind !== 'necro'); if (small == null) return;
    const fg = foe.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(small)); if (!fg || CE.creatures(S, fg).length < 2) return;
    const own = foe.owner;
    const dest = nb(fg.pos).map(k => ({ k, h: S.map.h[k] })).filter(x => x.h && x.h.o && !x.h.pit);
    const friend = own >= 0 ? dest.map(x => CE.groupsAt(S, x.k).find(o => o.owner === own && !foe.groups.includes(o.id))).find(o => o && CE.fits(S, o.cards.concat([small]))) : null;
    const empty = dest.find(x => !CE.groupsAt(S, x.k).length); const slot = own >= 0 ? CE.freeSlots(S, own)[0] : null;
    if (friend) { fg.cards.splice(fg.cards.indexOf(small), 1); friend.cards.push(small); }
    else if (empty && (own < 0 || slot)) { fg.cards.splice(fg.cards.indexOf(small), 1); CE.newGroup(S, { owner: own, slot, pos: empty.k, cards: [small], res: [0, 0, 0], wm: own < 0 }); }
    else return;
    foe.cr = foe.cr.filter(u => u !== small); CE.log(S, 'Cutter obliga a ' + CE.def(S, small).name + ' a retirarse de su escuadra.', { shade: [fg.pos] }); });
  if (cmb.att.cr.some(u => /^permeator/i.test(nm(S, u))) && cmb.def.cr.length >= 1 && cmb.kind !== 'crystal') {   // Permeator (attacking) freezes the most dangerous creature of the opposing squad: it cannot fight
    const val = u => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, u, i), 0); const fz = cmb.def.cr.slice().sort((x, y) => val(y) - val(x))[0];
    cmb.def.cr = cmb.def.cr.filter(u => u !== fz); CE.log(S, 'Permeator congela a ' + CE.def(S, fz).name + ': no puede combatir.'); if (!cmb.def.cr.length) cmb.instant = 'att'; }   // FAQ: a one-creature squad is frozen and therefore killed
  [['att', 'def'], ['def', 'att']].forEach(([me, fo]) => {   // Giant Slime Puddle: enemy Small and Medium creatures get stuck and cannot fight
    if (!cmb[me].cr.some(u => /^giant slime puddle/i.test(nm(S, u))) || cmb.kind === 'crystal') return;
    const pg = cmb[me].groups.map(id => S.groups[id]).find(gg => gg && gg.cards.some(u => /^giant slime puddle/i.test(nm(S, u)))); const gAt = u => cmb[fo].groups.map(id => S.groups[id]).find(gg => gg && gg.cards.includes(u));
    const isStuck = u => { const d = CE.def(S, u); const fg = gAt(u); return /^[SM]$/.test(d.size || '') && CE.isCreature(S, u) && pg && fg && pg.pos && fg.pos && CE.isAdj(pg.pos, fg.pos); };   // only enemy Small/Medium creatures in squads ADJACENT to the Puddle (Necromancers included)
    const keep = cmb[fo].cr.filter(u => !isStuck(u)); const stuck = cmb[fo].cr.filter(u => !keep.includes(u));
    if (!stuck.length) return; if (!keep.length) keep.push(stuck.sort((x, y) => CE.w(S, y) - CE.w(S, x))[0]);   // at least one must remain to fight
    cmb[fo].cr = keep; CE.log(S, 'Giant Slime Puddle atrapa a ' + stuck.filter(u => !keep.includes(u)).map(u => CE.def(S, u).name).join(', ') + ': no pueden combatir.'); });
  const fa = CE.sideFlags(S, cmb.att), fd = CE.sideFlags(S, cmb.def);
  cmb.att.fl = fa; cmb.def.fl = fd; cmb.att.role = 'att'; cmb.def.role = 'def';
  cmb.firstFlag = fd.first && !fa.first ? 'def' : 'att';
  if (cmb.kind === 'combat' && cmb.def.cr.some(u => /^shadow serpent soldier/i.test(nm(S, u))) && !fa.first) cmb.firstFlag = 'def';   // Shadow Serpent Soldier: attacked, it attacks first
  CE.ev(S, { t: 'fightStart', att: cmb.att.groups, def: cmb.def.groups, kind: cmb.kind });
  if (cmb.instant) { cmb.wins = cmb.instant === 'att' ? [3, 0] : [0, 3]; CE.log(S, 'Se acaba el combate: ' + (cmb.instant === 'att' ? 'el atacante' : 'el defensor') + ' no tiene oponentes.'); return CE.finishFight(S); }
  CE.fightStep(S);
};
CE.chooserOf = function (S, role) {
  const cmb = S.cmb; const side = cmb[role]; if (side.owner >= 0) return side.owner; const other = cmb[role === 'att' ? 'def' : 'att']; return other.owner;
};
/* who picks the attribute of the current round and which ones are allowed (hexagon rule + Opposition Mirror / Mourning Face Mace / Stabbist) */
CE.pickInfo = function (S) {
  const c = S.cmb; const own = (side, re) => side.cr.concat(CE.sideItems(S, side)).some(u => re.test(nm(S, u)));
  const defRole = c.round === 0 ? (c.firstFlag === 'def' ? 'def' : 'att') : (c.round === 1 ? (c.firstFlag === 'def' ? 'att' : 'def') : 'att');
  let lg;
  if (c.round === 0) lg = (c.ranged && c.rangedBegin != null) ? [c.rangedBegin] : [0, 1, 2, 3, 4, 5];
  else { const f = c.attrs[0], L = (f + 5) % 6, R = (f + 1) % 6; lg = c.round === 1 ? [L, R] : [c.attrs[1] === L ? R : L]; }
  let who = defRole;
  let mirA = own(c.att, /^opposition mirror/), mirD = own(c.def, /^opposition mirror/); const maceA = own(c.att, /^mourning face mace/), maceD = own(c.def, /^mourning face mace/);
  const clash = (mirA || mirD) && (maceA || maceD) || (mirA && mirD);   // two such items cancel each other: combat occurs normally
  const unused = [0, 1, 2, 3, 4, 5].filter(i => !c.attrs.includes(i));
  if (!clash && (mirA !== mirD) && !(c.round === 0 && c.ranged && c.rangedBegin != null)) { who = mirA ? 'att' : 'def'; lg = unused; }
  else if (!clash && maceA && c.round > 0 && c.attrs[0] === 5 && who === 'att') lg = Array.from(new Set(lg.concat([5])));   // Mourning Face Mace: attacking with Weapon, the squad may pick Weapon again
  if (c.round === 1 && who === 'def' && own(c.def, /^stabbist/)) lg = unused;   // Stabbist: any attribute not yet used when defending
  return { who, lg };
};
CE.legalAttrs = function (S) { return CE.pickInfo(S).lg; };
CE.fightStep = function (S, choice) {
  const c = S.cmb; if (!c) return;
  for (let guard = 0; guard < 8; guard++) {
    if (c.done) return;
    // winner by 2 wins?
    if (c.wins[0] >= 2 || c.wins[1] >= 2 || c.round >= 3) return CE.finishFight(S);
    const pi = CE.pickInfo(S), who = pi.who, lg = pi.lg;
    let pick = choice != null && lg.includes(choice) ? choice : null; choice = null;
    if (lg.length === 1) pick = lg[0];
    if (pick == null) {
      const p = CE.chooserOf(S, who);
      if (S.players[p].ai && CE.AI && CE.AI.optAttr) pick = CE.AI.optAttr(S, p, who, lg); else if (S.players[p].ai || c.auto) pick = CE.aiAttr ? CE.aiAttr(S, who, lg) : lg[0];
      else { S.pend = { t: 'attr', who: p, role: who, opts: lg, round: c.round }; S.ph = S.ph === 'cmb' ? 'cmb' : S.ph; S.pendFrom = S.pendFrom || S.ph; S.ph = 'cmb'; return; }
    }
    CE.rollRound(S, pick);
  }
};
CE.rollRound = function (S, pick) {
  const c = S.cmb; const a = c.att, d = c.def; const i = pick;
  const noRollA = d.fl && d.fl.noRoll, noRollD = a.fl && a.fl.noRoll;
  let ra = noRollA ? 0 : CE.d(S, 12), rd = noRollD ? 0 : CE.d(S, 12);
  let ta = CE.sideAttr(S, a, d, i, 'att') + CE.spendBoost(S, a, i), td = CE.sideAttr(S, d, a, i, 'def') + CE.spendBoost(S, d, i);
  let A_ = ta + ra, D_ = td + rd, guard = 0;
  while (A_ === D_ && guard++ < 20) { ra = noRollA ? 0 : CE.d(S, 12); rd = noRollD ? 0 : CE.d(S, 12); A_ = ta + ra; D_ = td + rd; }
  let win = A_ > D_ ? 0 : 1;
  { const w0 = win, sd = win === 0 ? d : a; // Floating Sabre: the losing side re-rolls one die with +3 (once per combat)
    if (sd.sabre && !(sd.fl && sd.fl.noRoll)) { const nr = CE.d(S, 12) + 3; if (win === 0) { rd = nr; D_ = td + rd; win = A_ > D_ ? 0 : 1; } else { ra = nr; A_ = ta + ra; win = A_ > D_ ? 0 : 1; } sd.sabre = 0; CE.log(S, 'Sable flotante: relanza un dado (+3).'); } }
  // automatic round wins (Demon Prince on weapon, Brain Burn)
  const af = a.fl || {}, df = d.fl || {};
  if (af.autoWin === A[i] && df.autoWin !== A[i]) win = 0; else if (df.autoWin === A[i] && af.autoWin !== A[i]) win = 1;
  [['att', 0], ['def', 1]].forEach(([r, w]) => { const s = c[r]; if (s.burn && ['dd', 'ar', 'wp'].includes(A[i]) && win !== w) { win = w; CE.useSpell(S, s.burn); s.burn = 0; CE.log(S, 'Quemadura mental: gana la ronda automáticamente.'); } });
  c.attrs[c.round] = i; c.wins[win]++; c.round++;
  if (c.round === 1) [[c.att, c.def], [c.def, c.att]].forEach(([me, foe]) => {   // Sticky Mucus: items used by the opposing side pass to the Mucus' squad after the first fight round
    const mu = me.cr.find(u => /^sticky mucus/i.test(nm(S, u))); if (mu == null || me.owner == null) return; const mg = me.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(mu)); if (!mg) return;
    foe.its.slice().forEach(it => { if (CE.def(S, it).kind === 'spell') return; const src = foe.groups.map(id => S.groups[id]).find(g => g && g.cards.includes(it)); if (!src || !CE.canTake(S, mg, it)) return; src.cards.splice(src.cards.indexOf(it), 1); mg.cards.push(it); foe.its = foe.its.filter(x => x !== it); me.its.push(it); CE.log(S, 'Sticky Mucus se queda con ' + CE.def(S, it).name + '.', { shade: [mg.pos] }); }); });
  c.att.cr.concat(c.def.cr).forEach(u => { const cc = S.cards[u]; if (cc && cc.sap > 0) cc.sap--; if (cc && cc.bd > 0) cc.bd--; });
  c.log.push({ attr: A[i], a: ta, d: td, ra, rd, tot: [A_, D_], win });
  CE.ev(S, { t: 'round', attr: A[i], a: ta, d: td, ra, rd, win, round: c.round });
};
CE.finishFight = function (S) {
  const c = S.cmb; c.done = true; const attWon = c.wins[0] > c.wins[1];
  CE.ev(S, { t: 'fightEnd', attWon, log: c.log, kind: c.kind, att: c.att.groups, def: c.def.groups });
  CE.resolveFight(S, c, attWon);
  if (c.astral && c.astral.length) { const hit = c.astral.map(u => [[...c.att.groups, ...c.def.groups].map(id => S.groups[id]).find(g => g && g.cards.includes(u)) || Object.values(S.groups).find(g => g.cards.includes(u)), u]).filter(x => x[0]); if (hit.length) { try { CE.killCreatures(S, hit, null); } catch (e) { if (CE.debug) throw e; } } }   // the creatures dominated by Astral Worm die once the combat is over
  S.lastFight = { att: c.att.groups.slice(), def: c.def.groups.slice(), attWon, log: c.log, kind: c.kind, actor: c.actor, attOwner: c.att.owner, defOwner: c.def.owner, attNames: c.att.cr.map(u => CE.def(S, u).name), defNames: c.def.cr.map(u => CE.def(S, u).name) };
  S.cmb = null; S.pend = null; if (S.ph === 'cmb') S.ph = S.pendFrom || 'sq'; S.pendFrom = null;
  if (S.chain) CE.nextChain(S);
};

/* ---------- consequences ---------- */
const DEATHFX = [
  [/armored gas/, 'st', -3], [/1,?000 scorpions/, 'all', -2], [/plague person/, 'all', -2], [/spiny bug/, 'st', -3], [/skeletal mess/, 'wp', -3], [/^disembowelist/, 'st', -6], [/^disembowelist/, 'bt', -6]
];
CE.deathFx = function (S, e, t) {
  if (!S.cards[t]) return; const cc = S.cards[t]; cc.pm = cc.pm || [0, 0, 0, 0, 0, 0];
  e.fx.forEach(f => { if (f.k === 'wisp') { const mr = CE.moveRate(S, t); cc.mvm = (cc.mvm || 0) - (mr - Math.floor(mr / 2)); CE.log(S, 'Efecto de muerte de ' + e.name + ': el movimiento de ' + CE.def(S, t).name + ' se reduce a la mitad (permanente).'); }
    else { (f.at === 'all' ? [0, 1, 2, 3, 4, 5] : [A.indexOf(f.at)]).forEach(i => { cc.pm[i] += f.v; }); CE.log(S, 'Efecto de muerte de ' + e.name + ' sobre ' + CE.def(S, t).name + ': ' + (f.at === 'all' ? 'todos' : CE.ANAME[f.at]) + ' ' + f.v + ' permanente.'); } });
};
/* a human owner of a dead creature with a death effect picks the victim among the victorious creatures */
CE.openDq = function (S) {
  while (S.dq && S.dq.length && !S.pend && !S.cmb && !S.over) { const e = S.dq[0]; e.cands = e.cands.filter(x => S.cards[x] && Object.values(S.groups).some(g => g.cards.includes(x)));
    if (!e.cands.length) { S.dq.shift(); continue; } if (e.cands.length === 1) { CE.deathFx(S, e, e.cands[0]); S.dq.shift(); continue; }
    S.pend = { t: 'dpick', who: e.who, name: e.name, cands: e.cands.slice(), fx: e.fx }; S.pendFrom = S.pendFrom || S.ph; S.ph = 'dpick'; return; }
};
CE.killGroup = function (S, g, killerP, ctx) {
  if (!S.groups[g.id]) return;
  if (S.aw && S.aw.eyes && S.aw.eyes.g === g.id) S.aw.eyes = { pos: g.pos };
  if (g.beast) CE.beastDead(S, g, killerP); const owner = g.owner; const pos = g.pos; let gore = 0;
  const victors = ctx && ctx.victors || [];
  for (const u of CE.creatures(S, g).slice()) {
    const d = CE.def(S, u); const sz = d.size; gore += sz === 'L' ? 3 : sz === 'M' ? 2 : sz === 'S' ? 1 : 0;
    const n = d.name.toLowerCase(); const kp = ({ L: 3, M: 2, S: 1, T: 0.5 })[sz] || 1; const wk = ({ L: 1, M: 0.5, S: 0.25, T: 0.125 })[sz] || 0.25;
    if (killerP != null && killerP >= 0) { const P = S.players[killerP]; if (owner >= 0) P.ke += kp; else P.kw += wk; P.killed.push(u); }
    // death-triggered abilities
    if (d.fx.poison && S.cmb) { const pz = [S.cmb.att, S.cmb.def].map(x => x && x.pz).find(z => z && z.by === u); if (pz && S.cards[pz.u]) { const cc = S.cards[pz.u]; cc.pm = cc.pm || [0, 0, 0, 0, 0, 0]; Object.keys(pz.pen).forEach(k => { cc.pm[A.indexOf(k)] += pz.pen[k]; }); CE.log(S, 'El veneno de ' + d.name + ' queda adherido a ' + CE.def(S, pz.u).name + ' para siempre.'); } }
    if (victors.length) { const fxs = []; if (/^noxious wisp/.test(n)) fxs.push({ k: 'wisp' }); for (const [re, at, v] of DEATHFX) if (re.test(n)) fxs.push({ k: 'pm', at, v });
      if (fxs.length) { const cands = victors.filter(x => S.cards[x]); if (cands.length) { const e = { who: owner, name: d.name, fx: fxs, cands }; const human = owner >= 0 && S.players[owner] && !S.players[owner].ai;
        if (human && cands.length > 1) { (S.dq = S.dq || []).push(e); }   // the owner of the dead creature chooses the victim (window after the fight)
        else { const val = x => [0, 1, 2, 3, 4, 5].reduce((t, i) => t + CE.baseAttr(S, x, i), 0); CE.deathFx(S, e, cands.slice().sort((x, y) => val(y) - val(x))[0]); } } } }   // AI / wandering monsters: the best victim
    if (/bloated worm/.test(n) && g.pos && S.map.h[g.pos] && S.map.h[g.pos].o && !S.map.h[g.pos].pit && S.map.h[g.pos].lair == null && S.map.h[g.pos].crystal == null) { S.map.h[g.pos].carcass = true; CE.log(S, 'El cadáver del Bloated Worm bloquea el túnel: debe excavarse (el excavador gana 4 Gore).', { shade: [g.pos] }); } else if (/bloated worm/.test(n)) gore += 4; if (/mud gripper/.test(n) && ctx && ctx.victorG) CE.freezeGroup(S, ctx.victorG, 1); if (/root people|armored slug/.test(n) && ctx && ctx.victorG) CE.freezeGroup(S, ctx.victorG, /root/.test(n) ? CE.d(S, 4) : CE.d(S, 4));
    if (d.kind === 'necro' && owner >= 0) { g.cards = g.cards.filter(x => x !== u);
      if (!d.mini) CE.necroDead(S, owner, killerP);
      else if (!Object.values(S.groups).some(x => x.owner === owner && x.cards.some(y => CE.def(S, y).kind === 'necro'))) CE.necroDead(S, owner, killerP);   // a split Black Wizard dies only when both halves are dead
      else if (g.slot === 'N') { const o2 = Object.values(S.groups).find(x => x.owner === owner && x.id !== g.id && x.cards.some(y => CE.def(S, y).kind === 'necro')); if (o2) { g.slot = null; o2.slot = 'N'; } } }
    else g.cards = g.cards.filter(x => x !== u);
  }
  // things left on the floor
  if (ctx && ctx.box) { g.cards.forEach(u => { if (S.cards[u]) S.cards[u].gone = 1; }); }   // failed Subdue: the squad is removed from the game
  else { const left = g.cards.slice(); left.forEach(u => { if (CE.def(S, u).kind === 'necro') return; CE.floorCard(S, pos, u); });
    let gpos = pos; const vg = ctx && ctx.victorG;   // Rolling Death: the victor puts the corpse's Gore 6 spaces away (here: the open space closest to its Necromancer)
    if (vg && S.groups[vg.id] && CE.creatures(S, vg).some(u => /^rolling death/i.test(CE.def(S, u).name)) && (g.res[1] + gore) > 0) {
      const ng = vg.owner >= 0 ? CE.playerGroups(S, vg.owner).find(x => x.slot === 'N') : null; const cand = Object.keys(S.map.h).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && dist(k, pos) === 6);
      if (cand.length) { cand.sort((x, y) => (ng ? dist(x, ng.pos) - dist(y, ng.pos) : 0)); gpos = cand[0]; CE.log(S, 'Rolling Death: el Gore del cadáver rueda 6 espacios.', { shade: [gpos] }); } }
    if (gpos === pos) CE.floorRes(S, pos, [g.res[0], g.res[1] + gore, g.res[2]]); else { CE.floorRes(S, pos, [g.res[0], 0, g.res[2]]); CE.floorRes(S, gpos, [0, g.res[1] + gore, 0]); } }
  CE.ev(S, { t: 'death', pos, owner, gore });
  CE.log(S, (owner >= 0 ? 'Escuadra de ' + S.players[owner].name : 'Monstruos errantes') + ' aniquilados.' + (gore ? ' Dejan ' + gore + ' Gore.' : ''), { shade: [pos] });
  delete S.groups[g.id]; CE.cleanFloor(S);
};
CE.freezeGroup = (S, g, n) => { if (g) g.frozen = Math.max(g.frozen || 0, n); };
CE.necroDead = function (S, p, killerP) {
  const P = S.players[p]; if (!P.alive) return; P.alive = false; CE.log(S, '¡El nigromante de ' + P.name + ' ha muerto!');
  for (const g of CE.playerGroups(S, p).slice()) { g.owner = -1; g.slot = null; g.dig = null; g.wm = true; }
  CE.ev(S, { t: 'necroDead', p });
  CE.checkWin && CE.checkWin(S);
};

/* ---------- hostiles / targets ---------- */
CE.flankers = function (S, att, target) {
  // squads of attacker owner adjacent to the target hex that have not acted
  return Object.values(S.groups).filter(g => g.owner === att.owner && g.id !== att.id && CE.isAdj(g.pos, target.pos) && CE.canAct(S, g) && !CE.hasWildMove && true);
};
CE.rangedInfo = function (S, g, tgtPos) {
  let best = null; const cr = CE.creatures(S, g);
  for (const u of cr) { const fx = CE.def(S, u).fx.ranged; if (fx && dist(g.pos, tgtPos) <= fx.range) { best = best || []; best.push({ u, range: fx.range, begin: fx.begin }); } }
  for (const u of CE.items(S, g)) { const d = CE.def(S, u); if (/spear/i.test(d.name) && dist(g.pos, tgtPos) <= 3) { best = best || []; best.push({ u: cr[0], range: 3, begin: 'wp', item: u }); } }
  return best;
};
CE.hasLOS = function (S, a, b, g) {   // terrain AND any other squad / wandering monster in between blocks sight (unless the ranged creature ignores line of sight)
  if (g && CE.creatures(S, g).some(u => { const f = CE.def(S, u).fx.ranged; return f && f.los === false; })) return true;
  const L = CE.line(a, b); for (let i = 1; i < L.length - 1; i++) { const h = S.map.h[L[i]]; if (!h || !h.o) return false; if (CE.groupsAt(S, L[i]).length) return false; } return true; };

/* resolve everything after a fight */
CE.resolveFight = function (S, c, attWon) {
  const attG = c.att.groups.map(id => S.groups[id]).filter(Boolean), defG = c.def.groups.map(id => S.groups[id]).filter(Boolean);
  const actor = c.actor;
  { const ws = attWon ? c.att : c.def;   // Corruptor: the victor draws a card from the Abyss / Summon deck
    if (ws.owner >= 0 && c.kind !== 'crystal') ws.cr.filter(u => /^corruptor/i.test(nm(S, u))).forEach(u => { const k = CE.def(S, u).deck === 's' ? 's' : 'a'; const cu = CE.drawConj(S, k, true); if (cu != null) { S.players[ws.owner].hand.push(cu); CE.log(S, 'Corruptor: ' + S.players[ws.owner].name + ' roba una carta del mazo ' + CE.DECKNAME[k] + '.'); } }); }
  if (c.kind === 'crystal') {
    const p = c.target.owner;
    if (attWon) { CE.log(S, '¡Cristal Ctónico de ' + S.players[p].name + ' destruido!'); const ng = Object.values(S.groups).find(g => g.owner === p && g.slot === 'N'); if (ng) CE.killGroup(S, ng, actor, { victors: c.att.cr, victorG: attG[0] }); else CE.necroDead(S, p, actor); const P = S.players[p]; if (P.alive) CE.necroDead(S, p, actor); }
    else if (!c.ranged) attG.forEach(g => CE.killGroup(S, g, c.def.owner >= 0 ? c.def.owner : null, { victors: c.def.cr }));   // a lost ranged attack never kills the attacker
    attG.forEach(g => { if (S.groups[g.id]) CE.markActed(S, g); }); return;
  }
  if (c.kind === 'subdue') {
    if (attWon) { defG.forEach(w => CE.captureWild(S, attG[0], w, 'subdue')); } else { attG.forEach(g => CE.killGroup(S, g, null, { victors: c.def.cr, box: true })); }
    attG.forEach(g => { if (S.groups[g.id]) CE.markActed(S, g); }); return;
  }
  if (c.ranged) {
    if (attWon && c.att.owner >= 0 && c.att.cr.some(u => /^scarrist/i.test(nm(S, u)))) {   // Scarrist: if victor of its Ranged attack the enemy is subdued (killed if no squad marker is free)
      defG.forEach(g => { if (!S.groups[g.id]) return; const sl = CE.freeSlots(S, c.att.owner); if (g.owner >= 0 && g.slot === 'N' || !sl.length || !CE.creatures(S, g).length) { CE.killGroup(S, g, actor, { victors: c.att.cr, victorG: attG[0] }); return; } g.owner = c.att.owner; g.slot = sl[0]; g.wm = false; g.dig = null; CE.markActed(S, g); CE.log(S, 'Scarrist somete a la escuadra enemiga.', { shade: [g.pos] }); });
    }
    else if (attWon) defG.forEach(g => CE.killGroup(S, g, actor, { victors: c.att.cr, victorG: attG[0] }));
    else if (c.defRanged) attG.forEach(g => CE.killGroup(S, g, c.def.owner >= 0 ? c.def.owner : null, { victors: c.def.cr, victorG: defG[0] }));
    attG.forEach(g => { if (S.groups[g.id]) CE.markActed(S, g); }); return;
  }
  { const ws = attWon ? c.att : c.def, ls = attWon ? c.def : c.att; const lgs = (attWon ? defG : attG);   // Living Gate: the victor subdues the opponent instead of killing it (killed if no squad marker is free)
    if (ws.owner >= 0 && ws.cr.some(u => /^living gate/i.test(nm(S, u)))) { const wg = (attWon ? attG : defG)[0]; const taken = [];
      lgs.forEach(g => { if (!S.groups[g.id] || (g.owner >= 0 && g.slot === 'N')) return; const sl = CE.freeSlots(S, ws.owner); if (!sl.length || !CE.creatures(S, g).length) return; g.owner = ws.owner; g.slot = sl[0]; g.wm = false; g.dig = null; CE.markActed(S, g); taken.push(g.id); CE.log(S, 'Living Gate somete a la escuadra vencida.', { shade: [g.pos] }); });
      if (taken.length) { (attWon ? defG : attG).splice(0, 99, ...lgs.filter(g => !taken.includes(g.id))); } } }
  if (c.part) {   // one fight of a chain: only the fought creatures die; a defeated High Hellion keeps attacking and dies at the end
    if (attWon) { const hit = []; c.def.cr.forEach(u => { const dg = defG.find(g => g && S.groups[g.id] && g.cards.includes(u)); if (dg) hit.push([dg, u]); }); CE.killCreatures(S, hit, actor); }
    else if (S.chain && S.chain.hell) S.chain.lost = true; else { attG.forEach(g => CE.killGroup(S, g, c.def.owner >= 0 ? c.def.owner : null, { victors: c.def.cr, victorG: defG[0] })); S.chain = null; }
    attG.forEach(g => { if (S.groups[g.id]) CE.markActed(S, g); }); return; }
  if (!c.batDone && c.kind === 'combat') {   // Bat Web: when killed, the enemy must fight just Bat Web again at double its strength
    const ls = attWon ? c.def : c.att, bw = ls.cr.find(u => /^bat web/i.test(nm(S, u)));
    if (bw != null) { c.batDone = true; const wG = (attWon ? attG : defG).filter(g => S.groups[g.id]), lG = (attWon ? defG : attG).filter(g => S.groups[g.id]);
      if (wG.length && lG.length) { const ws = CE.mkSide(S, wG, attWon ? 'att' : 'def'), bs = CE.mkSide(S, lG, attWon ? 'def' : 'att', { only: [bw] }); bs.its = []; S.cards[bw].dup = true;
        CE.log(S, 'Bat Web muere: el vencedor debe combatir otra vez solo contra Bat Web con fuerza doble.'); const won = CE.autoFight(S, null, attWon ? ws : bs, attWon ? bs : ws); delete S.cards[bw].dup;
        const winnerAgain = attWon ? won : !won; if (!winnerAgain) { attWon = !attWon; CE.log(S, 'Bat Web vence en el segundo combate.'); } } } }
  if (!c.rematch && (attWon ? c.def : c.att).cr.some(u => /^haunter/i.test(nm(S, u)))) {   // Haunter: the killed squad fights once more before dying
    const aG = attG.filter(g => S.groups[g.id]), dG = defG.filter(g => S.groups[g.id]);
    if (aG.length && dG.length) { const a2 = CE.mkSide(S, aG, 'att'), d2 = CE.mkSide(S, dG, 'def'); CE.log(S, 'Haunter: la escuadra derrotada combate de nuevo antes de morir.'); const w2 = CE.autoFight(S, null, a2, d2); attWon = w2; c.rematch = true; CE.log(S, w2 ? 'El atacante vence en el combate extra.' : 'El defensor vence en el combate extra.'); }
  }
  if (attWon) { defG.forEach(g => CE.killGroup(S, g, actor, { victors: c.att.cr, victorG: attG[0] })); }
  else { attG.forEach(g => CE.killGroup(S, g, c.def.owner >= 0 ? c.def.owner : (c.def.owner < 0 ? null : null), { victors: c.def.cr, victorG: defG[0] })); if (c.def.owner < 0) { /* wandering monsters killed nobody gains */ } }
  attG.forEach(g => { if (S.groups[g.id]) CE.markActed(S, g); });
  // wild monsters with Haunter etc. are ignored
};

/* ---------- initiate attacks (used by turn.js) ---------- */
CE.attackSides = function (S, atkIds, tgtId, kind, opt) {
  opt = opt || {};
  const atk = atkIds.map(id => S.groups[id]); const tgt = S.groups[tgtId];
  const attSide = CE.mkSide(S, atk, 'att'); let defGroups = [tgt];
  // defensive flank: enemy squads adjacent to the attackers' squads vs: friendly squads of defender adjacent to target? (only for non-ranged)
  if (kind !== 'ranged') {
    const defOwner = tgt.owner;
    if (defOwner >= 0) { /* defensive flank: all the defender's squads adjacent to the attackers fight together */ const fl = Object.values(S.groups).filter(g => g.owner === defOwner && g.id !== tgt.id && !g.prot && !g.beast && g.pos && atk.some(a => CE.isAdj(a.pos, g.pos))); defGroups = defGroups.concat(fl); const wm = Object.values(S.groups).filter(g => g.owner < 0 && !g.prot && !g.beast && !g.inert && g.pos && atk.some(a => CE.isAdj(a.pos, g.pos))); defGroups = defGroups.concat(wm); /* wandering monsters next to the attacker join the enemy squad's flank */ }
    else { const buddies = Object.values(S.groups).filter(g => g.owner < 0 && g.id !== tgt.id && !g.prot && g.pos && CE.isAdj(g.pos, tgt.pos)); defGroups = defGroups.concat(buddies); }
  }
  const defSide = CE.mkSide(S, defGroups, 'def');
  let ranged = false, defRanged = false;
  if (kind === 'ranged') {
    ranged = true; const infos = atk.map(a => CE.rangedInfo(S, a, tgt.pos)).filter(Boolean); const only = [];
    infos.forEach(l => l.forEach(x => only.push(x.u))); attSide.cr = attSide.cr.filter(u => only.includes(u));
    const beg = infos.flat().find(x => x.begin); opt.rangedBegin = beg ? A.indexOf(beg.begin) : null;
    // defender ranged creatures that can answer
    const dr = CE.creatures(S, tgt).filter(u => { const f = CE.def(S, u).fx.ranged; return f && dist(atk[0].pos, tgt.pos) <= f.range; });
    if (dr.length && tgt.owner >= 0) { defRanged = true; defSide.cr = dr; }
  }
  if (tgt.beast === 'emperor') attSide.its = [];
  return { attSide, defSide, ranged, defRanged, rangedBegin: opt.rangedBegin };
};
})(typeof window !== 'undefined' ? window : globalThis);

CE.useSpell = function (S, u) { const g = Object.values(S.groups).find(x => x.cards.includes(u)); if (!g) return; g.cards.splice(g.cards.indexOf(u), 1); CE.discardConj(S, u); if (!g.cards.length) delete S.groups[g.id]; };

/* kill chosen creatures inside their squads (bombs, scythe); killerP gets the kill points */
CE.killCreatures = function (S, list, killerP) {
  const byG = new Map(); list.forEach(([g, u]) => { if (!byG.has(g.id)) byG.set(g.id, { g, us: [] }); byG.get(g.id).us.push(u); });
  byG.forEach(({ g, us }) => { if (!S.groups[g.id]) return; const all = CE.creatures(S, g);
    if (all.every(u => us.includes(u))) { CE.killGroup(S, g, killerP, {}); return; }
    us.forEach(u => g.cards.splice(g.cards.indexOf(u), 1)); const tid = CE.newGroup(S, { owner: g.owner, slot: null, pos: g.pos, cards: us.slice(), res: [0, 0, 0] }); CE.killGroup(S, S.groups[tid], killerP, {}); });
};
CE.blast = function (S, p, g, r, pred, srcName) {
  const hit = []; Object.values(S.groups).forEach(o => { if (!o.pos || o.inert || o.beast || o.prot || CE.dist(o.pos, g.pos) > r) return; if (o.owner !== p && o.owner >= 0 && CE.lich(S, o)) return;   /* Lich Knight reflects the item: its squad is spared */ CE.creatures(S, o).forEach(u => { if (pred(u, o)) hit.push([o, u]); }); });
  CE.log(S, S.players[p].name + ' usa ' + srcName + ': ' + hit.length + ' criatura(s) destruida(s).', { shade: [g.pos] }); CE.ev(S, { t: 'death', pos: g.pos });
  CE.killCreatures(S, hit, p); CE.eyesBlast(S, g.pos, r); return hit.length;
};
/* bombs used by a defender who is engaged in combat (FAQ: a bomb may be used on the rival's turn only if engaged in combat) */
CE.BOMBRE = /^(disfigure bomb|shrapnel bomb|astral bomb)/i;
CE.bombInfo = function (S, d) { const n = d.name; const isSm = u => CE.def(S, u).size === 'S', notN = u => CE.def(S, u).kind !== 'necro';
  if (/^disfigure/i.test(n)) return { r: () => 1, avg: 1, pred: u => /^[ML]$/.test(CE.def(S, u).size) && notN(u) };
  if (/^shrapnel/i.test(n)) return { r: () => CE.d(S, 4), avg: 2, pred: u => isSm(u) && notN(u) };
  if (/^astral/i.test(n)) return { r: () => 1, avg: 1, pred: () => true };
  return null; };
CE.defBombs = function (S, g) { return g ? g.cards.filter(u => CE.def(S, u).kind === 'item' && CE.BOMBRE.test(CE.def(S, u).name)) : []; };
CE.bombGain = function (S, p, g, u) {   // value of enemy creatures it would kill minus own
  const sp = CE.bombInfo(S, CE.def(S, u)); if (!sp) return -9; const val = c => ((CE.def(S, c).cost || [0, 0, 0]).reduce((x, y) => x + y, 0) || 1) + (CE.def(S, c).kind === 'necro' ? 8 : 0); let gain = 0;
  Object.values(S.groups).forEach(o => { if (!o.pos || o.inert || o.beast || o.prot || CE.dist(o.pos, g.pos) > sp.avg) return; const mine = o.owner === p; if (!mine && o.owner >= 0 && CE.lich(S, o)) return; CE.creatures(S, o).forEach(c => { if (sp.pred(c, o)) gain += mine ? -val(c) : val(c); }); });
  return gain; };
CE.detonate = function (S, p, g, u) {
  const d = CE.def(S, u), sp = CE.bombInfo(S, d); if (!sp || !g.cards.includes(u)) return 0;
  g.cards.splice(g.cards.indexOf(u), 1); CE.discardConj(S, u); return CE.blast(S, p, g, sp.r(), sp.pred, d.name); };
CE.ITEMUSE = /^(disfigure bomb|shrapnel bomb|astral bomb|scythe|gas bomb|blinding prism|giant claw|black iron sledge|clambercleave|floating eye)/i;
CE.astralCheck = function (S, gid) {
  const g = S.groups[gid]; if (!g || g.owner < 0) return; const b = g.cards.find(u => /^astral bomb/i.test(CE.def(S, u).name)); if (!b) return;
  if (CE.d(S, 4) !== 4) return; g.cards.splice(g.cards.indexOf(b), 1); CE.discardConj(S, b); CE.log(S, '¡La Bomba Astral explota!'); CE.blast(S, g.owner, g, 1, () => true, 'la Bomba Astral');
};

CE.ACTUSE = /^(magnetic rune stone|blood sloth|centipede whip|harbiter|altar of appeasement|brain sentry|insidious one|taker|idol of monster control|ogre lord|mind chanter|putrid essence|cave serpent)/i;
/* Living Gore: any Small within 1 space dies instantly (even friendly, never Necromancers) */
CE.gorePulse = function (S) {
  const lg = []; Object.values(S.groups).forEach(g => { if (!g.pos) return; CE.creatures(S, g).forEach(u => { if (/^living gore/i.test(CE.def(S, u).name)) lg.push([g, u]); }); });
  lg.forEach(([g, lu]) => { const hit = []; Object.values(S.groups).forEach(o => { if (!o.pos || o.inert || o.beast || o.prot || CE.dist(o.pos, g.pos) > 1) return; CE.creatures(S, o).forEach(u => { if (u !== lu && CE.def(S, u).size === 'S' && CE.def(S, u).kind !== 'necro') hit.push([o, u]); }); });
    if (hit.length) { CE.log(S, 'Living Gore aniquila ' + hit.length + ' criatura(s) pequeña(s) cercana(s).', { shade: [g.pos] }); CE.killCreatures(S, hit, g.owner >= 0 ? g.owner : null); } });
};

/* Gas Bomb: 3 connected spaces (one adjacent to the ignitor) are closed for D4 rounds; occupants must leave */
CE.gasSet = (S) => { const st = new Set(); (S.gas || []).forEach(z => z.cells.forEach(k => st.add(k))); return st; };
CE.gasBomb = function (S, p, g) {
  const open = k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit && !(S.lair || []).some(L => L.crystal === k);
  const score = cells => { let sc = 0; cells.forEach(k => { CE.groupsAt(S, k).forEach(o => { sc += o.owner === p ? -3 : o.beast || o.inert ? 0 : 2; }); CE.nb(k).forEach(n2 => CE.groupsAt(S, n2).forEach(o => { if (o.owner !== p && !o.beast) sc += 0.5; })); }); return sc; };
  let best = null, bs = -1e9; const seen = new Set();
  CE.nb(g.pos).filter(open).forEach(a1 => { const grow = (cells) => { if (cells.length === 3) { const sig = cells.slice().sort().join('|'); if (seen.has(sig)) return; seen.add(sig); const sc = score(cells); if (sc > bs) { bs = sc; best = cells; } return; }
    const fr = new Set(); cells.forEach(c => CE.nb(c).forEach(n2 => { if (open(n2) && !cells.includes(n2) && n2 !== g.pos) fr.add(n2); })); fr.forEach(n2 => grow(cells.concat([n2]))); }; grow([a1]); });
  if (!best) return false;
  const d = CE.d(S, 4); S.gas = (S.gas || []).concat([{ cells: best, left: d }]); const gas = CE.gasSet(S);
  Object.values(S.groups).forEach(o => { if (!o.pos || !gas.has(o.pos) || o.beast || o.inert) return; const dest = CE.nb(o.pos).find(k => open(k) && !gas.has(k) && (!CE.groupsAt(S, k).length || CE.groupsAt(S, k).every(x => x.owner === o.owner && CE.fits(S, x.cards.concat(o.cards)))));
    if (dest) { const fr = CE.groupsAt(S, dest).find(x => x.owner === o.owner && x.id !== o.id); if (fr) CE.mergeInto(S, fr, o); else o.pos = dest; } });
  CE.log(S, S.players[p].name + ' libera gas en 3 espacios durante ' + d + ' ronda(s).', { shade: best }); CE.ev(S, { t: 'gas', cells: best }); return true;
};
/* Blinding Prism: every enemy squad within 3 spaces breaks up; creatures run to their Necromancer, those that cannot become Wandering Monsters */
CE.prism = function (S, p, g) {
  const open = k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].pit;
  const sq = Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== p && o.slot !== 'N' && o.pos && !o.beast && !o.inert && CE.dist(o.pos, g.pos) <= 3 && !CE.shielded(S, o)); let run = 0, wild = 0;
  sq.forEach(o => { const e = o.owner; const N = Object.values(S.groups).find(x => x.owner === e && x.slot === 'N'); CE.creatures(S, o).slice().forEach(u => {
    if (!S.groups[o.id]) return; const rate = CE.moveRate(S, u); let dest = null;
    if (N) { const seen = new Map([[o.pos, 0]]); const q = [o.pos]; for (let i = 0; i < q.length && !dest; i++) { const k = q[i], dk = seen.get(k); if (dk >= rate) continue; for (const n2 of CE.nb(k)) { if (seen.has(n2) || !open(n2)) continue; if (CE.groupsAt(S, n2).some(x => x.owner !== e)) continue; seen.set(n2, dk + 1); q.push(n2);
      if (CE.isAdj(n2, N.pos) && n2 !== N.pos) { const fr = CE.groupsAt(S, n2).find(x => x.owner === e && x.id !== o.id); if (!fr ? CE.freeSlots(S, e).length > 0 : CE.fits(S, fr.cards.concat([u]))) { dest = n2; break; } } } } }
    o.cards.splice(o.cards.indexOf(u), 1);
    if (dest) { const fr = CE.groupsAt(S, dest).find(x => x.owner === e && x.id !== o.id); if (fr) fr.cards.push(u); else CE.newGroup(S, { owner: e, slot: CE.freeSlots(S, e)[0], pos: dest, cards: [u], res: [0, 0, 0] }); run++; }
    else { CE.newGroup(S, { owner: -1, slot: null, pos: o.pos, cards: [u], res: [0, 0, 0], wm: true }); wild++; } });
    if (S.groups[o.id] && !CE.creatures(S, o).length) { const left = o.cards.slice(); left.forEach(u => CE.floorCard(S, o.pos, u)); if (o.res.some(x => x)) CE.floorRes(S, o.pos, o.res.slice()); delete S.groups[o.id]; } });
  CE.cleanFloor && CE.cleanFloor(S); CE.log(S, S.players[p].name + ' usa el Prisma Cegador: ' + run + ' criatura(s) huyen hacia su nigromante y ' + wild + ' se vuelven errantes.', { shade: [g.pos] }); return run + wild > 0;
};
