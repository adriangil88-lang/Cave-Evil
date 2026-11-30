/* Cave Evil digital – menu, controller, dock, modals, log, audio, tutorial */
(function (root) {
'use strict';
const CE = root.CE, UI = root.UI, AI = CE.AI; const { dist } = CE;
const $ = UI.$, esc = UI.esc;
const AWID = { bitch: 'c/m14', pit: 'c/m15', statue: 'c/m16', emperor: 'c/m17', goat: 'ui/aw_goatcard' };
const AWTXT = {
  pit: 'Foso de la Sombra Infinita: al despertar, el primer nigromante que llegue al Foso (a partir del siguiente ciclo) gana.',
  bitch: 'Maldita Diosa del Mal: al despertar aparece cada ciclo junto al nigromante con menos puntos de muerte enemigos y lo combate. Derrótala para ganar.',
  statue: 'Estatua Oscura de la Muerte: revelada, báñala con 6 puntos de muerte para disparar su mirada. Despierta, destrúyela y lleva sus Ojos a tu Cristal Ctónico.',
  emperor: 'Emperador del Mal Eterno: camina hacia el nigromante del jugador con más puntos de muerte enemigos. Quien lo mate gana.',
  goat: 'Viejo Cabrón Negro: con 9 puntos de muerte enemigos, arrodíllate a su lado y gana. Despierto, embiste y destripa escuadras; solo un nigromante puede combatirlo.'
};
const DECKS = ['b', 'c', 's', 'a'];
const RNAME = ['Metal', 'Gore', 'Llama de Sombra'], RICON = ['◆', '●', '✦'], RCOL = ['#d6c27a', '#e0483f', '#a98be8'];
const ANAME = ['Fuerza', 'Especial', 'Esquiva', 'Sed de sangre', 'Armadura', 'Arma'];
const DNAME = { b: 'Soborno', c: 'Construcción', s: 'Invocación', a: 'Abismo' };

/* ---------- implementation tier for card effects (honest coverage) ---------- */
CE.fxImpl = function (d) {
  const fx = d.fx || {}; const has = Object.keys(fx.bonus || {}).length || Object.keys(fx.pen || {}).length || Object.keys(fx.flags || {}).length || fx.ranged || fx.mv || fx.mvHalf;
  if (d.kind === 'event') return CE.EVENTS && CE.EVENTS[d.name.toLowerCase().replace(/’/g, "'")] ? 'auto' : 'stat';
  if (!d.text || /^\s*$/.test(d.text)) return 'auto';
  if (/^(astral worm|blood sloth|hellion lord|vapor|horned syphonous|magnetic rune stone|iron gate|centipede whip|scarrist|noxious wisp|armored gas|skeletal mess|spiny bug|plague person|1,?000 scorpions|disembowelist|leech|blood boss|ghoul|corbar|caveling commander|horned hunched one|hunched hulk|shoddy abomination|backpack|cave cart|crap cart|mud gripper|root people|armored slug|salaman|ghoul witch|necrovat|demonic duplication|disfigure bomb|shrapnel bomb|astral bomb|scythe|mind chanter|lost spheroid|living gate|insanity demon|ogre lord|sticky mucus|idol of monster control|permeator|cutter|sewer ogre|torch of hell|necro assistant|larval corpse pile|fungal follower|hideous statue|maw of transcendence|hallway horror|crystal shield|harbiter|brain sentry|insidious one|taker|altar of appeasement|living gore|corruptor|freeze|banishment|curse of ancient|corrosive spray|demon follower|collapse|chaotic collapse|controlled collapse|enhanced expedition|insidious excavation|sap strength|mind control|peon mind|chain lightning|override lord|black death|brain burn|floating sabre|bone wagon|death thruster|necro priest|murder giant|ogre|haunter|stabbist|mourning face mace|opposition mirror|bat web|rolling death|shadow serpent|greater ghoul|putrid essence|cave serpent|high hellion|attacktite|gas bomb|blinding prism|tormentor|necro ?giant|unknown ghost|bone shovel|bleding beast|bleeding beast|black wizard|blood sorcerer|ice dead sorceress|psychomancer of fire|rotten magi|hellbitch|giant slime puddle|lich knight|shadow orb|burrowing swine|hell swine|maggot swarm|giant claw|black iron sledge|mystic flare|necrotic devil|clambercleave|horned hellion|hellion hollower|cavelings?|bloated worm|floating eye)/i.test(d.name)) return 'auto';
  return has ? 'part' : 'stat';
};
const IMPL = { auto: ['full', 'Efecto automático'], part: ['part', 'Efecto parcial'], stat: ['stat', 'Solo estadísticas: aplica el texto a mano'] };

/* ---------- audio ---------- */
let AC = null; UI.mute = false;
try { UI.mute = localStorage.getItem('ce_mute') === '1'; } catch (e) { }
UI.snd = function (t) {
  if (UI.mute) return; try {
    AC = AC || new (root.AudioContext || root.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    const P = { click: [520, .05, 'triangle', .05], hit: [110, .25, 'sawtooth', .12], dice: [300, .12, 'square', .04], turn: [330, .35, 'sine', .08], win: [660, .6, 'triangle', .1], dig: [90, .3, 'square', .08], bad: [140, .3, 'sawtooth', .08], spawn: [220, .4, 'sine', .08] }[t] || [400, .1, 'sine', .05];
    o.type = P[2]; o.frequency.value = P[0]; if (t === 'win') o.frequency.linearRampToValueAtTime(990, AC.currentTime + .5); if (t === 'hit') o.frequency.exponentialRampToValueAtTime(40, AC.currentTime + P[1]);
    g.gain.value = P[3]; g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + P[1]); o.start(); o.stop(AC.currentTime + P[1]);
  } catch (e) { }
};

/* ---------- toast / hint ---------- */
UI.toast = function (msg, ms) { const el = $('#toast'); const d = document.createElement('div'); d.textContent = msg; el.appendChild(d); setTimeout(() => d.remove(), ms || 3200); while (el.children.length > 4) el.firstChild.remove(); };
UI.hint = (t) => { $('#hint').textContent = t || ''; };

/* ---------- modal helpers ---------- */
UI.modal = function (html, opt) {
  const m = $('#modal'); m.hidden = false; m.innerHTML = '<div class="mbox ' + ((opt && opt.cls) || '') + '">' + html + '</div>'; UI.modalOpen = true;
  m.onclick = (e) => { if (e.target === m && opt && opt.dismiss) UI.closeModal(); };
  if (opt && opt.on) opt.on(m);
  m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => UI.closeModal());
  return m;
};
UI.closeModal = function () { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; UI.modalOpen = false; const f = UI.afterModal; UI.afterModal = null; if (f) f(); else UI.tick(); };
const on = (m, sel, fn) => m.querySelectorAll(sel).forEach(el => el.onclick = (e) => { UI.snd('click'); fn(el, e); });
const cardImg = (S, u) => 'style="background-image:url(' + UI.cardUrl(S, u) + ')"';
const RSHORT = ['Metal', 'Gore', 'Alma'];
const resBadge = (r) => '<span class="res">' + [0, 1, 2].map(i => '<i style="color:' + RCOL[i] + '" title="' + RNAME[i] + '"><span aria-hidden="true">' + RICON[i] + '</span> ' + r[i] + '<small class="rl">' + RSHORT[i] + '</small></i>').join('') + '</span>';
const costTxt = (c) => c ? [0, 1, 2].filter(i => c[i]).map(i => '<span style="color:' + RCOL[i] + '">' + c[i] + RICON[i] + '</span>').join(' ') || '—' : '—';

/* ---------- save / load ---------- */
/* multiple saved games: ce_sv_idx = [{id,ts,label,...}], data in ce_sv_<id> (old single slot 'ce_save' is migrated) */
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
UI.saveIdx = function () { let ix = []; try { ix = JSON.parse(lsGet('ce_sv_idx') || '[]'); } catch (e) { ix = []; }
  const old = lsGet('ce_save'); if (old && !ix.some(x => x.id === 'old')) { try { const o = JSON.parse(old); ix.push(UI.saveMeta('old', o.S, o.cfg)); localStorage.setItem('ce_sv_old', old); localStorage.setItem('ce_sv_idx', JSON.stringify(ix)); localStorage.removeItem('ce_save'); } catch (e) { } }
  return ix.sort((a, b) => b.ts - a.ts); };
UI.saveMeta = function (id, S, cfg) { const hum = S.players.filter(p => !p.ai).map(p => p.name); return { id, ts: Date.now(), mode: cfg.mode, level: cfg.level, cycle: S.cycle, eye: S.eye, adv: !!S.opts.adv, names: S.players.map(p => p.name), label: cfg.mode === 'ai' ? (S.players.length > 2 ? S.players.length + ' jugadores · contra ' + (S.players.length - 1) + ' IAs' : 'Contra la IA') + ' (' + ['', 'Fácil', 'Medio', 'Difícil'][cfg.level || 2] + ')' : cfg.mode === 'hot' ? S.players.length + ' jugadores · mismo dispositivo' : S.players.length + ' jugadores · a distancia', hum }; };
UI.save = function () { const S = UI.S; if (!S || S.over) return; if (!UI.cfg.gid) UI.cfg.gid = 'g' + Date.now().toString(36);
  const id = UI.cfg.gid; S.fx = [];
  const put = () => { localStorage.setItem('ce_sv_' + id, JSON.stringify({ S, cfg: UI.cfg, rival: UI.rival, net: UI.cfg.mode === 'net' ? { log: UI.netLog, sent: UI.netSent } : null }));
    const ix = UI.saveIdx().filter(x => x.id !== id); ix.push(UI.saveMeta(id, S, UI.cfg)); ix.sort((a, b) => b.ts - a.ts);
    ix.slice(10).forEach(x => { try { localStorage.removeItem('ce_sv_' + x.id); } catch (e) { } }); localStorage.setItem('ce_sv_idx', JSON.stringify(ix.slice(0, 10))); };
  try { put(); } catch (e) { try { const ix = UI.saveIdx(); const last = ix[ix.length - 1]; if (last && last.id !== id) { localStorage.removeItem('ce_sv_' + last.id); localStorage.setItem('ce_sv_idx', JSON.stringify(ix.filter(x => x.id !== last.id))); } put(); } catch (e2) { } } };
UI.hasSave = () => UI.saveIdx().length > 0;
UI.deleteSave = function (id) { try { localStorage.removeItem('ce_sv_' + id); localStorage.setItem('ce_sv_idx', JSON.stringify(UI.saveIdx().filter(x => x.id !== id))); } catch (e) { } };
UI.loadSave = function (id) { try { const o = JSON.parse(localStorage.getItem('ce_sv_' + id)); CE.regBeasts(); o.cfg.gid = id; UI.netLog = o.net ? o.net.log : []; UI.netSent = o.net ? o.net.sent : 0; UI.start(o.S, o.cfg, o.rival); } catch (e) { UI.toast('No se pudo cargar la partida'); } };
UI.load = function () { const ix = UI.saveIdx(); if (ix.length) UI.loadSave(ix[0].id); };

/* ---------- menu ---------- */
UI.menu = function () {
  $('#game').hidden = true; $('#menu').hidden = false; UI.S = null; clearTimeout(UI.aiT);
  const cfg = UI.cfgNew = UI.cfgNew || { mode: 'ai', level: 2, adv: true, prot: true, bd: true, name: 'Nigromante', n: 2, seats: ['h', 'h', 'h', 'h'] };
  try { const sv = JSON.parse(localStorage.getItem('ce_cfgNew')); if (sv && !UI.cfgLoaded) { Object.assign(cfg, sv); } UI.cfgLoaded = 1; } catch (e) { }
  const seg = (id, opts, cur) => '<div class="seg" id="' + id + '">' + opts.map(o => '<button data-v="' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
  $('#menu').innerHTML = '<div class="mwrap"><div class="logo">Cave Evil<small>Nigromantes · Cavernas · Sombra Infinita</small></div>' +
    UI.firstRunBox() + UI.savesBox() + '<div class="cards3"><div class="box"><h3>Nueva partida</h3><div class="muted" style="margin-bottom:6px">Modo</div>' + seg('sMode', [['ai', 'Contra IA'], ['hot', 'Mismo móvil'], ['net', 'A distancia']], cfg.mode) +
    '<div class="muted" style="margin:10px 0 6px">Número de jugadores</div>' + seg('sN', [[2, '2'], [3, '3']], Math.min(3, cfg.n || 2)) + '<div class="muted" id="nhint" style="margin-top:4px"></div><div id="seatbox"></div>' +
    '<div id="lvlbox"><div class="muted" style="margin:10px 0 6px">Nivel de la IA</div>' + seg('sLvl', [[1, 'Fácil'], [2, 'Medio'], [3, 'Difícil']], cfg.level) + '</div>' +
    '<div class="muted" style="margin:10px 0 6px">Tu nombre</div><input type="text" id="nm" maxlength="16" value="' + esc(cfg.name) + '">' +
    '<div style="margin-top:10px"><label class="chk"><input type="checkbox" id="oAdv"' + (cfg.adv ? ' checked' : '') + '> Reglas avanzadas (sacrificio, derrumbes, túneles, flanqueo al excavar)</label><label class="chk"><input type="checkbox" id="oProt"' + (cfg.prot ? ' checked' : '') + '> Protectores en santuarios y templos</label><label class="chk"><input type="checkbox" id="oBd"' + (cfg.bd ? ' checked' : '') + '> Cartas de Diamante Negro</label><label class="chk"><input type="checkbox" id="oLong"' + (cfg.long ? ' checked' : '') + '> Partida larga (el Ojo avanza solo al invocar criaturas)</label></div>' +
    '<div class="row" style="margin-top:14px"><button class="btn pri" id="go">' + (cfg.mode === 'net' ? 'Crear partida' : 'Empezar') + '</button>' + (cfg.mode === 'net' ? '<button class="btn" id="join">Unirme con código</button>' : '') + '' + (UI.hasSave() ? '<button class="btn" id="cont">Continuar</button>' : '') + '</div></div>' +
    '<div class="box"><h3>Cómo se juega</h3><p class="muted" style="margin:0 0 10px">Tu nigromante invoca criaturas, excava cuevas y destruye al rival (o a su Cristal Ctónico) antes de que despierte el Mal bajo el Foso.</p><div class="row"><button class="btn pri" id="tutg">Tutorial jugable (primer turno)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg3">Escenario tutorial: la primera escaramuza (combate)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg4">Escenario tutorial: cerco en la guarida (flanqueo)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg5">Escenario tutorial: el Ojo y la bomba (Floating Eye)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg6">Escenario tutorial: un Hellion contra todos (combates encadenados)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg7">Escenario tutorial: asalto al Cristal (cómo se gana)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg8">Escenario tutorial: el Caballero Lich (reflejo de conjuros)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg9">Escenario tutorial: Attacktite (peleas por separado)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg10">Escenario tutorial: Chain Lightning (trazar el rayo)</button></div><div class="row" style="margin-top:8px"><button class="btn pri" id="tutg11">Escenario tutorial: contratar y excavar (recursos)</button></div><div class="row" style="margin-top:8px"><button class="btn" id="netg">Guía: cómo jugar a distancia</button></div><div class="row" style="margin-top:8px"><button class="btn" id="tut">Guía rápida</button><button class="btn ghost" id="rules">Resumen de reglas</button></div>' +
    '<h3 style="margin-top:18px">IA con autoaprendizaje</h3><p class="muted" style="margin:0 0 10px">La IA viene preentrenada jugando contra sí misma, sigue aprendiendo de tus partidas en este dispositivo y puedes dejar que entrene sola (solo conserva lo aprendido si luego gana a la versión anterior). Partidas aprendidas: <b id="nlearn">' + (localStorage.getItem('ce_ai_n') || 0) + '</b></p><p class="muted" style="margin:0 0 10px">La IA también <b>se adapta a tu forma de jugar</b>: observa si atacas mucho o poco, si presionas su guarida… y ajusta su estrategia, recordando tu perfil por nombre en este dispositivo. <span id="oppd"></span></p><div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px"><button class="btn sm" id="opptg"></button><button class="btn sm ghost" id="oppfg">Olvidar mi perfil</button></div><div class="row" style="flex-wrap:wrap;gap:6px"><button class="btn sm pri" id="stn">Entrenar jugando contra sí misma</button><select id="stg"><option value="20">20 partidas</option><option value="40" selected>40 partidas</option><option value="100">100 partidas</option></select><button class="btn sm ghost" id="rst">Reiniciar aprendizaje</button></div><div class="muted" id="stp" style="margin-top:6px"></div></div>' +
    '<div class="box"><h3>En el móvil</h3><p class="muted" style="margin:0">Abre esta página en el navegador del móvil y usa «Añadir a pantalla de inicio» para tenerla como app. Se adapta a móvil, tableta y PC. La partida se guarda sola.</p><h3 style="margin-top:18px">Cobertura de cartas</h3><p class="muted" style="margin:0" id="cov"></p><h3 style="margin-top:18px">Sin conexión</h3><p class="muted" style="margin:0" id="offst"></p></div></div></div>';
  const m = $('#menu');
  const segs = (id, k, num) => m.querySelectorAll('#' + id + ' button').forEach(b => b.onclick = () => { cfg[k] = num ? +b.dataset.v : b.dataset.v; m.querySelectorAll('#' + id + ' button').forEach(x => x.classList.toggle('on', x === b)); if (id === 'sMode') { $('#go').textContent = cfg.mode === 'net' ? 'Crear partida' : 'Empezar'; let j = $('#join'); if (cfg.mode === 'net' && !j) { $('#go').insertAdjacentHTML('afterend', '<button class="btn" id="join">Unirme con código</button>'); $('#join').onclick = UI.netJoinModal; } if (cfg.mode !== 'net' && j) j.remove(); } });
  segs('sMode', 'mode'); segs('sLvl', 'level', 1); segs('sN', 'n', 1); $('#lvlbox').style.display = cfg.mode !== 'hot' || (cfg.seats || []).some((x, i) => i < (cfg.n || 2) && x !== 'h') ? '' : 'none';
  const seatUp = () => { const n = cfg.n || 2; cfg.seats = cfg.seats || ['h', 'h', 'h', 'h'];
    const hint = cfg.mode === 'ai' ? 'Tú contra ' + (n - 1) + ' IA' + (n > 2 ? 's' : '') + '.' : cfg.mode === 'net' ? (n > 2 ? 'Dos jugadores a distancia; las ' + (n - 2) + ' IA' + (n > 3 ? 's' : '') + ' restantes las juega el anfitrión.' : '') : 'Cada asiento puede ser una persona o una IA.';
    $('#nhint').textContent = hint;
    $('#lvlbox').style.display = cfg.mode === 'ai' || cfg.mode === 'net' && n > 2 || (cfg.mode === 'hot' && cfg.seats.slice(0, n).some(x => x !== 'h')) ? '' : 'none';
    $('#seatbox').innerHTML = cfg.mode === 'hot' ? '<div class="muted" style="margin:10px 0 6px">Asientos (en el sentido del reloj)</div>' + Array.from({ length: n }, (_, i) => '<div class="row" style="margin:3px 0"><span class="dot" style="background:' + UI.col[i] + '"></span><span style="min-width:74px">Jugador ' + (i + 1) + '</span><select data-seat="' + i + '"><option value="h"' + (cfg.seats[i] === 'h' ? ' selected' : '') + '>Persona</option><option value="ai"' + (cfg.seats[i] === 'ai' ? ' selected' : '') + '>IA</option></select></div>').join('') : '';
    m.querySelectorAll('[data-seat]').forEach(sel => sel.onchange = () => { cfg.seats[+sel.dataset.seat] = sel.value; seatUp(); });
    $('#go').textContent = cfg.mode === 'net' ? 'Crear partida' : 'Empezar'; };
  m.querySelectorAll('#sMode button, #sN button').forEach(b => b.addEventListener('click', seatUp)); seatUp();
  $('#go').onclick = () => { cfg.name = $('#nm').value.trim() || 'Nigromante'; cfg.adv = $('#oAdv').checked; cfg.prot = $('#oProt').checked; cfg.bd = $('#oBd').checked; cfg.long = $('#oLong').checked; try { localStorage.setItem('ce_cfgNew', JSON.stringify(cfg)); } catch (e) { } if (cfg.mode === 'net') UI.netCreate(cfg); else UI.newGame(cfg); try { if (root.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { } };
  if ($('#cont')) $('#cont').onclick = () => UI.load();
  if (UI.offUpdate) UI.offUpdate();
  if ($('#tutg5')) $('#tutg5').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'eye' }); };
  if ($('#tutg6')) $('#tutg6').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'chain' }); };
  if ($('#tutg7')) $('#tutg7').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'crystal' }); };
  if ($('#tutg8')) $('#tutg8').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'lich' }); };
  if ($('#tutg9')) $('#tutg9').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'attacktite' }); };
  if ($('#tutg10')) $('#tutg10').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'lightning' }); };
  if ($('#tutg11')) $('#tutg11').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'economy' }); };
  if ($('#netg')) $('#netg').onclick = () => UI.netGuide();
  if ($('#tutg4')) $('#tutg4').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'flank' }); };
  if ($('#tutg3')) $('#tutg3').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, name: 'Aprendiz', scn: 'skirmish' }); };
  if ($('#tutg')) $('#tutg').onclick = () => { try { localStorage.setItem('ce_tut_seen', '1'); } catch (e) { } UI.newGame({ mode: 'ai', level: 1, adv: false, prot: false, bd: true, name: 'Aprendiz', tut: true, seed: 20241 }); };
  m.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => UI.loadSave(b.dataset.sv));
  m.querySelectorAll('[data-svx]').forEach(b => b.onclick = (e) => { e.stopPropagation(); if (b.dataset.sure) { UI.deleteSave(b.dataset.svx); UI.menu(); } else { b.dataset.sure = 1; b.textContent = '¿Borrar?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = '🗑'; } }, 2500); } });
  if ($('#join')) $('#join').onclick = UI.netJoinModal;
  $('#tut').onclick = () => UI.tutorial(0); $('#rules').onclick = () => UI.rulesModal();
  $('#stn').onclick = () => { if (UI.trainer) { UI.trainer.stop(); $('#stn').disabled = true; $('#stp').textContent = 'Deteniendo y evaluando…'; return; }
    const g = +$('#stg').value; $('#stn').textContent = 'Detener'; $('#stp').textContent = 'Preparando…';
    UI.trainer = AI.selfTrain({ games: g }, (n, t) => { const e = $('#stp'); if (e) e.textContent = 'Entrenando… partida ' + n + ' de ' + t; },
      (r) => { UI.trainer = null; try { localStorage.setItem('ce_ai_n', (+localStorage.getItem('ce_ai_n') || 0) + r.games); } catch (e) { }
        const e = $('#stp'); if (e) { e.textContent = r.adopted ? 'Listo: ' + r.games + ' partidas. La IA nueva gana el ' + Math.round(r.score * 100) + '% contra la anterior y se ha adoptado.' : 'Listo: ' + r.games + ' partidas, pero la IA nueva no superó a la anterior (' + Math.round(r.score * 100) + '%), así que se conserva la de antes.'; } const b = $('#stn'); if (b) { b.disabled = false; b.textContent = 'Entrenar jugando contra sí misma'; } const nl = $('#nlearn'); if (nl) nl.textContent = localStorage.getItem('ce_ai_n') || 0; }); };
  { const nmv = () => ($('#nm') && $('#nm').value.trim()) || 'Nigromante';
    const oppUp = () => { const off = (() => { try { return localStorage.getItem('ce_opp_off') === '1'; } catch (e) { return false; } })(); if ($('#opptg')) $('#opptg').textContent = 'Adaptación al jugador: ' + (off ? 'no' : 'sí'); const sv = AI.opp.load(nmv()); AI.opp.saved = sv; const sv2 = AI.opp.m; AI.opp.m = null; $('#oppd').textContent = off ? '' : (sv ? AI.opp.describe() : 'Aún no tengo tu perfil: lo aprenderé jugando.'); AI.opp.m = sv2; };
    if ($('#opptg')) { oppUp(); $('#opptg').onclick = () => { try { localStorage.setItem('ce_opp_off', localStorage.getItem('ce_opp_off') === '1' ? '0' : '1'); } catch (e) { } oppUp(); };
      $('#oppfg').onclick = () => { AI.opp.forget(nmv()); oppUp(); UI.toast('Perfil olvidado'); }; if ($('#nm')) $('#nm').addEventListener('change', oppUp); } }
  $('#rst').onclick = () => { AI.reset(); try { localStorage.removeItem('ce_ai_n'); } catch (e) { } $('#nlearn').textContent = '0'; UI.toast('Aprendizaje reiniciado'); };
  let a = 0, p = 0, s = 0, tot = 0; Object.values(CE.DEFS).forEach(d => { if (!d.impl || d.beast) return; tot++; if (d.impl === 'auto') a++; else if (d.impl === 'part') p++; else s++; });
  $('#cov').innerHTML = tot + ' cartas: <b>' + a + '</b> con efecto automático, <b>' + p + '</b> parcial, <b>' + s + '</b> solo estadísticas (su texto se aplica a mano). Cada carta lo indica al inspeccionarla.';
};

/* ---------- game lifecycle ---------- */
UI.start = function (S, cfg, rival) {
  UI.S = S; UI.cfg = cfg; UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = null; UI.ctx = null; UI.ghost = null; UI.undo = []; UI.rival = rival || null; UI.mem = []; UI.mems = {}; try { const hi = S.players.findIndex(p => !p.ai); AI.opp.start(S, hi, hi >= 0 ? S.players[hi].name : '', cfg.mode === 'ai' && hi >= 0 && !cfg.tut && !cfg.scn && localStorage.getItem('ce_opp_off') !== '1'); } catch (e) { } UI.seenFight = S.lastFight; UI.logN = S.log.length; UI.viewer = cfg.mode === 'hot' ? S.turn : cfg.mode === 'net' ? cfg.seat : 0; if (cfg.mode !== 'net') { UI.netLog = []; UI.netSent = 0; }
  UI.rivalAcc = null; UI.needFit = true; UI.fast = false;
  $('#menu').hidden = true; $('#game').hidden = false; UI.resize(); UI.fit(); UI.needFit = false;
  if (UI.cv.width / UI.dpr < 700) { const me = cfg.mode === 'net' ? cfg.seat : S.players.findIndex(p => !p.ai); UI.centerOn(S.lair[me < 0 ? 0 : me].crystal, 1.0); }
  UI.buildTools(); UI.refresh(); UI.tick();
};
UI.buildPlayers = function (cfg) {
  const n = Math.max(2, Math.min(3, cfg.n || 2)); const lv = cfg.level || 2; const ln = AI.LEVELS[lv].name; let players;
  const ais = (k) => Array.from({ length: k }, (_, i) => ({ name: k > 1 ? 'IA ' + (i + 1) : 'IA ' + ln, ai: true, level: lv }));
  if (cfg.mode === 'ai') players = [{ name: cfg.name, ai: false }].concat(ais(n - 1));
  else players = Array.from({ length: n }, (_, i) => (cfg.seats && cfg.seats[i] === 'ai') ? { name: 'IA ' + (i + 1), ai: true, level: lv } : { name: i === 0 ? cfg.name : 'Jugador ' + (i + 1), ai: false });
  return players;
};
UI.newGame = function (cfg) {
  let players = UI.buildPlayers(cfg);
  if (cfg.mode === 'ai' && !cfg.tut) { const k = Math.floor(Math.random() * players.length); const h = players.shift(); players.splice(k, 0, h); }   // the human takes a random seat
  if (['skirmish', 'flank', 'eye', 'chain', 'crystal', 'lich', 'attacktite', 'lightning', 'economy'].includes(cfg.scn)) { const S = CE.newSkirmish(cfg.name, cfg.scn === 'skirmish' ? undefined : cfg.scn); UI.start(S, { mode: 'ai', level: 1, adv: cfg.scn !== 'skirmish' && cfg.scn !== 'flank' && cfg.scn !== 'eye', tut: true, scn: cfg.scn }, null); if (UI.coachBegin) UI.coachBegin(cfg.scn); return; }
  const S = CE.newGame({ players, long: cfg.long, adv: cfg.adv, prot: cfg.prot, bd: cfg.bd, seed: cfg.seed, first: cfg.tut ? 0 : undefined });
  UI.start(S, { mode: cfg.mode, level: cfg.level, adv: cfg.adv, tut: !!cfg.tut, n: players.length }, null);
  if (cfg.tut && UI.coachBegin) UI.coachBegin();
};

/* ---------- fx processing: animations, sounds, rival trail ---------- */
UI.processFx = function () {
  const S = UI.S; const fx = S.fx || []; S.fx = [];
  const humanIdx = S.players.findIndex(p => !p.ai);
  for (const e of fx) {
    if (e.t === 'move') { UI.anim.push({ g: e.g, path: e.path, t0: performance.now(), dur: Math.min(1500, 260 * Math.max(1, e.path.length - 1) + 120) }); if (S.players[e.p] && S.players[e.p].ai || UI.cfg.mode === 'hot') { /* tracked below */ } UI.snd('click'); }
    if (e.t === 'death') { UI.flashAt(e.pos, '#e0483f'); UI.snd('hit'); }
    if (e.t === 'tile') { UI.flashAt(e.cells[0], '#e8801f'); UI.snd('dig'); }
    if (e.t === 'collapse') { UI.flashAt(e.cells[0], '#999'); UI.snd('dig'); }
    if (e.t === 'invoke') { UI.flashAt(e.pos, '#a98be8'); UI.snd('spawn'); }
    if (e.t === 'event') { UI.toast('Evento: ' + e.name); UI.snd('spawn'); }
    if (e.t === 'reveal') { UI.toast('¡El Mal se revela: ' + CE.awName(S) + '!', 5000); UI.snd('bad'); }
    if (e.t === 'awake') { UI.toast('¡' + CE.awName(S) + ' DESPIERTA!', 6000); UI.snd('bad'); }
    if (e.t === 'pitOpen') UI.toast('El Foso está abierto: ¡corre hacia él!', 5000);
    if (e.t === 'bitch' || e.t === 'beastMove') UI.flashAt(e.pos, '#ff4a4a');
    if (e.t === 'turn') { UI.onTurn(e.p); }
    if (e.t === 'necroDead') { UI.toast('¡Ha muerto el nigromante de ' + S.players[e.p].name + '!', 4500); UI.snd('bad'); if (!S.over && S.players.every(x => x.ai || !x.alive) && S.players.some(x => !x.ai) && UI.cfg.mode !== 'net') { UI.fast = true; setTimeout(() => { if (UI.S === S && !S.over) UI.modal('<h2>Tu nigromante ha caído</h2><p class="muted">La partida sigue entre las IAs. Se juega rápido; puedes verla hasta el final o volver al menú.</p><div class="row"><button class="btn pri" data-close>Ver el final</button><button class="btn" id="mnd">Menú</button></div>'), $('#mnd') && ($('#mnd').onclick = () => { UI.closeModalSilent(); UI.menu(); }); }, 900); } }
  }
  // rival trail accumulation
  if (UI.rivalAcc) fx.forEach(e => { if (e.t === 'move' && e.p === UI.rivalAcc.p) { UI.rivalAcc.moves.push({ from: e.from, to: e.to, path: e.path || [e.from, e.to] }); UI.rivalAcc.cells.add(e.to); (e.path || []).forEach(k => UI.rivalAcc.cells.add(k)); } });
  const logs = S.log.slice(UI.logN); UI.logN = S.log.length;
  if (UI.rivalAcc) logs.forEach(l => { if (l.p === UI.rivalAcc.p && !l.start) { (l.shade || []).forEach(k => UI.rivalAcc.cells.add(k)); UI.rivalAcc.acts.push({ m: l.m, cells: l.shade || [] }); } });
  logs.slice(-3).forEach(l => { if (l.p !== UI.viewer && !l.start && UI.S.players[l.p].ai) { /* quiet */ } });
};
/* rival trail: moves/acts/cells tagged with the player who made them, so several rivals (AIs) can be followed at once */
UI.rvNorm = function (r) {
  if (!r) return { moves: [], acts: [], cells: [] };
  if (r.p == null && Array.isArray(r.cells) && (!r.cells.length || Array.isArray(r.cells[0]))) return r;   // already tagged
  return { moves: (r.moves || []).map(m => Object.assign({ p: r.p }, m)), acts: (r.acts || []).map(a => Object.assign({ p: r.p }, a)), cells: (r.cells ? [...r.cells] : []).map(k => [k, r.p]) };
};
UI.rvMerge = function (base, acc) {
  const b = UI.rvNorm(base); const a = UI.rvNorm(acc);
  return { moves: b.moves.concat(a.moves), acts: b.acts.concat(a.acts), cells: b.cells.concat(a.cells) };
};
UI.rvNow = function () { const r = UI.rvMerge(UI.rival, UI.rivalAcc); return r.moves.length || r.acts.length || r.cells.length ? r : null; };
UI.onTurn = function (p) {
  const S = UI.S;
  const hot = UI.cfg.mode === 'hot';
  if (UI.rivalAcc && UI.rivalAcc.p !== p) { if (hot) UI.rival = null; UI.rival = UI.rvMerge(UI.rival, UI.rivalAcc); UI.rivalAcc = null; }   // finished turn joins the trail since my last turn (each rival in its own colour)
  const human = UI.cfg.mode === 'net' ? p === UI.cfg.seat : !S.players[p].ai;
  if (hot || !human) { if (!hot && UI.rvFresh) { UI.rival = null; UI.rvFresh = false; } UI.rivalAcc = { p, moves: [], acts: [], cells: new Set() }; } else { UI.rivalAcc = null; UI.rvFresh = true; }
  if (human) { UI.snd('turn'); if (document.hidden) UI.notify('Cave Evil', 'Es tu turno: tu rival ha movido.'); }
};
UI.notify = function (title, body) {
  try { if (root.Notification && Notification.permission === 'granted') new Notification(title, { body }); } catch (e) { }
  try { const t0 = document.title; let n = 0; const iv = setInterval(() => { document.title = n++ % 2 ? t0 : '● Tu turno'; if (!document.hidden || n > 12) { clearInterval(iv); document.title = t0; } }, 900); } catch (e) { }
};

/* ---------- act / tick ---------- */
const UNDOABLE = ['move', 'step', 'pass', 'giveItem', 'dropItem', 'pick'];
UI.act0 = function (a) {
  const S = UI.S; if (!S || S.over) return;
  let hpre = null; try { hpre = UI.histPre(S, a); } catch (e) { }
  if (UNDOABLE.includes(a.a)) { UI.undo.push({ s: CE.clone(S), n: UI.netLog.length }); if (UI.undo.length > 12) UI.undo.shift(); } else if (a.a !== 'attr') UI.undo = [];
  let orec = null; try { orec = AI.opp.peek(S, a); } catch (e) { }
  const err = CE.apply(S, a);
  if (!err && orec) { try { AI.opp.commit(S, orec); } catch (e) { } }
  if (err) { UI.toast('Acción no válida (' + err + ')'); UI.snd('bad'); UI.undo.pop(); return err; }
  if (UI.cfg.mode === 'net') UI.netLog.push(a);
  try { UI.histPost(S, a, hpre); } catch (e) { }
  UI.after(a); return null;
};
/* optional confirmation of the player's actions (menu option «Confirmar mis acciones», off by default; applies to every human seat) */
try { UI.confirmActs = localStorage.getItem('ce_confirm') === '1'; } catch (e) { UI.confirmActs = false; }
const CONFIRMABLE = ['move', 'step', 'attack', 'crystal', 'hire', 'invoke', 'secondary', 'dig', 'pass', 'giveItem', 'cast', 'use', 'ability', 'dropItem', 'sac', 'abandon', 'end'];
UI.describeAct = function (a) {
  const S = UI.S, nmU = u => u != null && S.cards[u] ? CE.def(S, u).name : '', sq = id => { const g = S.groups[id]; return g ? (g.owner >= 0 ? 'escuadra ' + (g.slot || '') : 'monstruos errantes') : 'escuadra'; };
  switch (a.a) {
    case 'move': return 'Mover la ' + sq(a.g) + (a.cards && S.groups[a.g] && a.cards.length < S.groups[a.g].cards.length ? ' (solo parte de ella)' : '') + ' a la casilla elegida.';
    case 'step': return 'Dar un paso con la ' + sq(a.g) + '.';
    case 'attack': { const t = S.groups[a.tgt]; const who = t ? (t.owner >= 0 ? 'la escuadra ' + (t.slot || '') + ' de ' + S.players[t.owner].name : 'los monstruos errantes') : 'el objetivo'; const k = a.kind === 'ranged' ? 'Atacar a distancia a ' : a.kind === 'subdue' ? 'Intentar someter a ' : 'Atacar a '; return k + who + ' con ' + (a.atk || []).map(sq).join(' + ') + '.'; }
    case 'crystal': return 'Atacar el Cristal Ctónico rival con la ' + sq(a.g) + '.';
    case 'hire': return 'Contratar monstruos errantes con la ' + sq(a.g) + (a.u != null ? ' (solo «' + nmU(a.u) + '»)' : '') + '.';
    case 'invoke': return 'Invocar «' + nmU(a.u) + '»' + (a.dest && a.dest.k === 'new' ? ' en una nueva escuadra.' : a.dest && a.dest.k === 'N' ? ' en la escuadra del nigromante.' : ' en una escuadra adyacente.');
    case 'secondary': return 'Meditar: conjuración secundaria del mazo ' + (CE.DECKNAME && CE.DECKNAME[a.deck] || '') + '.';
    case 'dig': return 'Excavar con la ' + sq(a.g) + '.';
    case 'pass': return 'Pasar recursos de la ' + sq(a.from) + ' a la ' + sq(a.to) + '.';
    case 'giveItem': return 'Dar «' + nmU(a.u) + '» de la ' + sq(a.from) + ' a la ' + sq(a.to) + '.';
    case 'cast': return 'Lanzar el hechizo «' + nmU(a.u) + '».';
    case 'use': return 'Usar «' + nmU(a.u) + '».';
    case 'ability': return 'Usar el poder único del nigromante.';
    case 'dropItem': return 'Soltar «' + nmU(a.u) + '».';
    case 'sac': return 'Sacrificar «' + nmU(a.u) + '» para ganar su coste.';
    case 'abandon': return 'Abandonar «' + nmU(a.u) + '».';
    case 'end': return 'Terminar el turno.';
    default: return 'Ejecutar la acción «' + a.a + '».'; }
};
UI.FAQMAP = { move: ['movimiento'], step: ['movimiento'], attack: ['combate', 'flanco', 'distancia', 'someter'], crystal: ['combate'], hire: ['contratar', 'errantes'], invoke: ['invocar'], secondary: ['secundaria'], dig: ['excavar'], pass: ['conceptos'], giveItem: ['conceptos', 'objetos'], dropItem: ['objetos'], cast: ['hechizos'], use: ['objetos'], ability: ['nigro'], sac: ['avanzadas'], abandon: ['avanzadas'], end: ['turno'] };
/* «FAQ»: popup with the rules that apply to an action (before it is executed) */
UI.actionRules = function (a, back) {
  const S = UI.S, R = root.CE_RULES || []; let ids = (UI.FAQMAP[a.a] || ['turno']).slice();
  if (a.a === 'attack') ids = a.kind === 'ranged' ? ['combate', 'distancia'] : a.kind === 'subdue' ? ['someter', 'errantes'] : S.opts && S.opts.adv ? ['combate', 'flanco'] : ['combate'];
  const cards = []; const add = u => { if (u != null && S.cards[u] && !cards.includes(u)) cards.push(u); };
  add(a.u); (a.atk || []).forEach(id => { const g = S.groups[id]; if (g) g.cards.forEach(add); }); if (a.a === 'attack' && S.groups[a.tgt]) S.groups[a.tgt].cards.forEach(add);
  if (a.g != null && S.groups[a.g] && /^(move|step|dig|hire|crystal|use|cast)$/.test(a.a)) S.groups[a.g].cards.forEach(add);
  const ct = cards.map(u => CE.def(S, u)).filter(d => d.text && /ability|combat|item|spell|trinket|once|event|:/i.test(d.text)).map(d => '<li><b>' + esc(d.name) + '</b>: ' + esc(d.text) + '</li>').join('');
  const body = ids.map(id => R.find(c => c.id === id)).filter(Boolean).map(c => '<details open><summary>' + esc(c.t) + '</summary><div class="rb">' + c.h + '</div></details>').join('');
  UI.modal('<h2>❓ Reglas aplicables</h2><p class="muted">' + esc(UI.describeAct(a)) + '</p>' + (ct ? '<div class="rb"><h4>Habilidades de las cartas implicadas</h4><ul>' + ct + '</ul></div>' : '') + '<div class="rules-body">' + body + '</div><div class="row"><button class="btn pri" id="faqBack">' + (back ? 'Volver' : 'Cerrar') + '</button><button class="btn" id="faqAll">Reglamento completo</button></div>', { cls: 'rules-box' });
  $('#faqBack').onclick = () => { UI.closeModalSilent(); if (back) back(); else UI.refresh(); };
  $('#faqAll').onclick = () => { UI.closeModalSilent(); UI.rulesModal(ids[0]); };
};
UI.act = function (a) {
  const S = UI.S; if (!S || S.over) return;
  if ((UI.confirmActs || UI.faqArm) && CONFIRMABLE.includes(a.a) && S.players[S.turn] && !S.players[S.turn].ai && S.ph !== 'over') {
    UI.faqArm = false; const fb = document.querySelector('[data-t="faq"]'); if (fb) fb.style.borderColor = '';
    const show = () => { UI.modal('<h2>¿Confirmar acción?</h2><p>' + esc(UI.describeAct(a)) + '</p><div class="row"><button class="btn pri" id="cfOk">Confirmar</button><button class="btn" id="cfFaq">❓ Reglas de esta acción</button><button class="btn" id="cfNo">Cancelar</button></div>', { dismiss: true });
      $('#cfOk').onclick = () => { UI.closeModalSilent(); UI.act0(a); };
      $('#cfFaq').onclick = () => { UI.closeModalSilent(); UI.actionRules(a, show); };
      $('#cfNo').onclick = () => { UI.closeModalSilent(); UI.refresh(); }; };
    show(); return null; }
  return UI.act0(a);
};
UI.doUndo = function () {
  const u = UI.undo.pop(); if (!u) { UI.toast('Nada que deshacer'); return; }
  if (UI.cfg.mode === 'net' && u.n < UI.netSent) { UI.toast('Ya enviaste esa jugada'); UI.undo = []; return; }
  const s = u.s; UI.netLog.length = u.n;
  UI.S = s; UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = null; UI.seenFight = s.lastFight; UI.logN = s.log.length; UI.refresh(); UI.dirty = true;
};
UI.after = function (a) {
  { const S0 = UI.S; if (S0 && S0.peekSeq && S0.peekSeq !== UI.lastPeek) { UI.lastPeek = S0.peekSeq; const pk = S0.peek; if (pk && !S0.players[pk.who].ai) setTimeout(() => UI.modal('<h2>👁 Floating Eye</h2><p>Mano de ' + esc(S0.players[pk.of].name) + ':</p><ul>' + pk.hand.map(u => '<li>' + esc(CE.def(S0, u).name) + '</li>').join('') + '</ul><div class="row"><button class="btn pri" data-close>Cerrar</button></div>'), 50); } }
  UI.processFx(); const S = UI.S;
  if (UI.sel) { if (!S.groups[UI.sel.gid]) UI.sel = null; else UI.computeSel(); }
  if (a && a.a === 'move' && UI.sel) { /* keep selection on moved group */ const g = S.groups[UI.sel.gid]; if (!g) UI.sel = null; }
  UI.save(); UI.refresh(); UI.tick();
};
UI.tick = function () {
  const S = UI.S; if (!S || UI.modalOpen) return; clearTimeout(UI.aiT);
  if (S.lastFight !== UI.seenFight) { UI.seenFight = S.lastFight; if (UI.showFight(S.lastFight)) return; }
  if (S.over) { UI.gameOver(); return; }
  const actor = AI.actor(S); const P = S.players[actor];
  UI.hint('');
  if (UI.cfg.mode === 'net' && actor !== UI.cfg.seat && !(P.ai && UI.cfg.seat === 0)) { UI.netWait(); return; }   // extra AI seats are played by the host and sent to the guest like any other action
  if (P.ai) { UI.hint('🤖 ' + P.name + ' juega…'); UI.aiT = setTimeout(UI.aiStep, UI.fast ? 40 : Math.round(520 / (UI.spd || 1))); UI.renderDock(); return; }
  if (UI.cfg.mode === 'hot' && UI.viewer !== actor) { UI.viewer = actor; UI.modal('<h2>Turno de ' + esc(P.name) + '</h2><p class="muted">Pasa el dispositivo. Cuando estés listo, toca para ver tu mano y tus escuadras.</p><div class="row"><button class="btn pri" data-close>Estoy listo</button></div>'); UI.centerOn(UI.S.lair[actor].crystal); UI.refresh(); return; }
  UI.refresh(); UI.humanPrompt();
};
UI.aiStep = function () {
  const S = UI.S; if (!S || S.over || UI.modalOpen) return; const actor = AI.actor(S); const P = S.players[actor]; if (!P.ai) return UI.tick();
  const turnBefore = S.turnNo; const wasMine = S.turn;
  UI.mems = UI.mems || {}; const a = AI.step(S, actor, P.level || 2, AI.W, UI.mems[actor] = UI.mems[actor] || []); UI.lastAI = a;
  if (a && UI.cfg.mode === 'net') UI.netLog.push(a);
  try { UI.aiFollow(S, a, actor); } catch (e) { }
  UI.processFx(); UI.save(); UI.refresh(); UI.tick();
};
UI.centerSoft = function (k) { const [x, y] = CE.px(k, 30); const c = UI.cam; const w = UI.cv.width / UI.dpr / UI.cam.z / 2, h = UI.cv.height / UI.dpr / UI.cam.z / 2; if (Math.abs(x - c.x) > w * .8 || Math.abs(y - c.y) > h * .8) { c.x = x; c.y = y; UI.dirty = true; } };

/* ---------- pending prompts for the human ---------- */
UI.humanPrompt = function () {
  const S = UI.S, pd = S.pend; if (!pd) { if (S.ph === 'adj') { UI.hint('Fase 1 · Combate obligatorio contra enemigos adyacentes'); const t = CE.adjTargets(S)[0]; if (t && !UI.sel) { UI.select(t.g); UI.centerOn(S.groups[t.g].pos); } } else if (S.ph === 'sq') UI.hint(UI.sel ? 'Toca una casilla verde para mover' : 'Fase 3 · Acciones de escuadra'); return; }
  const P = S.players[pd.who];
  if (pd.t === 'startRes') { if (UI.coach && UI.coach.i < 2) return; return UI.startResModal(pd); }
  if (pd.t === 'conj') return UI.conjModal();
  if (pd.t === 'keep') return UI.keepModal(pd);
  if (pd.t === 'attr') return UI.fightModal(pd);
  if (pd.t === 'defbomb') { if (UI.ctx && UI.ctx.t === 'dtele') return; return UI.defBombModal(pd); }
  if (pd.t === 'dpick') return UI.dpickModal(pd);
  if (pd.t === 'efocus') return UI.efocusModal(pd);
  if (pd.t === 'wind') return UI.windModal(pd);
  if (pd.t === 'tk') return UI.tkModal(pd);
  if (pd.t === 'wpath') { if (!UI.ctx || UI.ctx.t !== 'wPath') { UI.eyeStart({ t: 'wPath' }, pd.cands); } const gg = UI.S.groups[pd.gid]; if (gg) UI.centerOn(gg.pos); UI.hint('Monstruos errantes: tú eliges su camino. Toca la casilla donde termina este monstruo'); return; }
  if (pd.t === 'espot') { if (!UI.ctx || UI.ctx.t !== 'eSpot') { UI.eyeStart({ t: 'eSpot' }, pd.cands); } UI.hint('Evento «' + (pd.name || '') + '»: toca la casilla iluminada donde colocarlo'); return; }
  if (pd.t === 'place') { UI.hint('Elige dónde colocar la loseta: «' + pd.name + '»'); if (!UI.ghost) UI.startGhost(); UI.renderDock(); }
};
UI.startResModal = function (pd) {
  const S = UI.S; const r = UI.coach && UI.coachRec ? UI.coachRec(S, pd.who).slice() : [1, 1, 1];
  const draw = () => { m.querySelector('#sr').innerHTML = [0, 1, 2].map(i => '<div class="deck"><b style="color:' + RCOL[i] + '">' + RICON[i] + ' ' + RNAME[i] + '</b><div class="row"><button class="btn sm" data-i="' + i + '" data-d="-1">−</button><b style="font-size:24px">' + r[i] + '</b><button class="btn sm" data-i="' + i + '" data-d="1">+</button></div></div>').join(''); const tot = r[0] + r[1] + r[2]; m.querySelector('#srok').disabled = tot !== 3; m.querySelector('#srt').textContent = tot + ' / 3'; on(m, '#sr button', (el) => { const i = +el.dataset.i, d = +el.dataset.d; if (r[i] + d >= 0 && (d < 0 || r[0] + r[1] + r[2] < 3)) r[i] += d; draw(); }); };
  const m = UI.modal('<h2>' + esc(S.players[pd.who].name) + ': recursos iniciales</h2><p class="muted">Tu nigromante empieza con tres recursos de valor 1 a tu elección. Con ellos invocarás a tus primeras criaturas.</p><div class="deckrow" style="grid-template-columns:repeat(3,1fr)" id="sr"></div><div class="row sp"><span class="pill" id="srt"></span><button class="btn pri" id="srok">Confirmar</button></div>');
  draw(); $('#srok').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'startRes', r: r.slice() }); };
};
UI.closeModalSilent = function () { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; UI.modalOpen = false; UI.afterModal = null; };
UI.conjModal = function () {
  const S = UI.S;
  const m = UI.modal('<h2>Conjuración del conocimiento prohibido</h2><p class="muted">Roba la primera carta de uno de los mazos. Puedes conservarla o descartarla por recursos. O toma la carta superior de un descarte (te la quedas).</p><div class="deckrow">' +
    DECKS.map(d => '<div class="deck"><div class="back" style="background-image:url(' + UI.asset('img/ui/back_' + d + '.webp') + ')"></div><b>' + DNAME[d] + '</b><span class="muted">' + S.deck[d].length + ' cartas</span><button class="btn sm pri" data-draw="' + d + '">Robar</button>' + (S.disc[d].length ? '<button class="cg" data-disc="' + d + '" title="Tomar del descarte" style="width:100%;aspect-ratio:5/7;border:2px solid var(--line);border-radius:4px;background:#000 center/cover url(' + UI.cardUrl(S, S.disc[d][S.disc[d].length - 1]) + ')"></button><span class="muted" style="font-size:12px">Descarte (tomar)</span>' : '') + '</div>').join('') + '</div>');
  on(m, '[data-draw]', el => { UI.closeModalSilent(); UI.act({ a: 'draw', deck: el.dataset.draw }); });
  on(m, '[data-disc]', el => { UI.closeModalSilent(); UI.act({ a: 'drawDisc', deck: el.dataset.disc }); });
  if (DECKS.every(d => !S.deck[d].length && !S.disc[d].length)) { m.querySelector('.deckrow').insertAdjacentHTML('afterend', '<button class="btn" id="skc">No quedan cartas: continuar</button>'); $('#skc').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'skipConj' }); }; }
};
UI.keepModal = function (pd) {
  const S = UI.S, d = CE.def(S, pd.u); const opts = CE.cardRes(S, pd.u);
  const m = UI.modal('<h2>Has robado: ' + esc(d.name) + '</h2><div class="bigcard" style="background-image:url(' + UI.cardUrl(S, pd.u) + ')"></div><div class="row" style="justify-content:center">Coste: ' + costTxt(d.cost) + '</div><div class="row" style="justify-content:center"><button class="btn pri" data-k="1">Conservar en la mano</button>' + opts.map(i => '<button class="btn" data-r="' + i + '">Descartar y tomar ' + d.cost[i] + ' ' + RNAME[i] + '</button>').join('') + '</div>');
  on(m, '[data-k]', () => { UI.closeModalSilent(); UI.act({ a: 'keep' }); });
  on(m, '[data-r]', el => { UI.closeModalSilent(); UI.act({ a: 'disc', res: +el.dataset.r }); });
};

/* ---------- combat ---------- */
const sideHtml = (S, side) => '<div class="side">' + side.cr.map(u => '<div class="mini" ' + cardImg(S, u) + ' title="' + esc(CE.def(S, u).name) + '"></div>').join('') + '<small class="muted">' + side.cr.map(u => esc(CE.def(S, u).name)).join(', ') + '</small></div>';
UI.fightModal = function (pd) {
  const S = UI.S, c = S.cmb; const att = c.att, def = c.def;
  const vals = (i) => [CE.sideAttr(S, att, def, i, 'att'), CE.sideAttr(S, def, att, i, 'def')];
  const myRole = pd.role; // role being chosen
  const log = c.log.map((r, i) => '<div class="rnd"><span>' + ANAME[CE.A.indexOf(r.attr)] + '</span><span>' + r.a + ' + <span class="die">' + r.ra + '</span></span><span><span class="die">' + r.rd + '</span> + ' + r.d + '</span><b class="' + (r.win === 0 ? 'win' : 'lose') + '">' + (r.win === 0 ? 'A' : 'D') + '</b></div>').join('');
  const youAtt = S.players[pd.who] && att.owner === pd.who;
  const m = UI.modal('<h2>Combate · ronda ' + (c.round + 1) + ' de 3</h2><div class="fight">' + sideHtml(S, att) + '<div class="muted" style="align-self:center;font:700 22px var(--disp)">contra</div>' + sideHtml(S, def) + '</div>' +
    '<div class="muted">' + (CE.pickInfo(S).lg.length > 2 && c.round > 0 ? 'Una carta (Espejo de Oposición, Stabbist…) permite elegir cualquier atributo aún no usado.' : c.round === 0 ? 'El atacante elige el primer atributo.' : c.round === 1 ? 'El defensor elige entre los atributos contiguos al primero.' : 'El tercero queda forzado.') + ' Gana quien suma más (valor + D12). Mejor de tres.</div>' +
    '<div class="ring">' + [0, 1, 2, 3, 4, 5].map(i => { const v = vals(i); const ok = pd.opts.includes(i); return '<button data-a="' + i + '" class="' + (ok ? 'ok' : '') + '" ' + (ok ? '' : 'disabled style="opacity:.35"') + '>' + ANAME[i] + '<small>Atacante ' + v[0] + ' · Defensor ' + v[1] + '</small></button>'; }).join('') + '</div>' + (log ? '<div>' + log + '</div>' : '') +
    '<div class="muted">Tú eliges como ' + (pd.role === 'att' ? 'atacante' : 'defensor') + '. Los números ya incluyen objetos y habilidades automáticas.</div>');
  on(m, '[data-a]:not([disabled])', el => { UI.closeModalSilent(); UI.snd('dice'); UI.act({ a: 'attr', i: +el.dataset.a }); });
};
UI.showFight = function (lf) {
  if (!lf) return false; const S = UI.S; const human = [lf.attOwner, lf.defOwner].some(o => o >= 0 && !S.players[o].ai);
  UI.snd(lf.attWon ? 'hit' : 'bad');
  const names = (a) => a.length ? a.map(esc).join(', ') : '—';
  const rows = lf.log.map(r => '<div class="rnd"><span>' + ANAME[CE.A.indexOf(r.attr)] + '</span><span>' + r.a + ' + <span class="die">' + r.ra + '</span> = <b>' + r.tot[0] + '</b></span><span><b>' + r.tot[1] + '</b> = <span class="die">' + r.rd + '</span> + ' + r.d + '</span><b class="' + (r.win === 0 ? 'win' : 'lose') + '">' + (r.win === 0 ? 'A' : 'D') + '</b></div>').join('');
  const who = (o) => o >= 0 ? S.players[o].name : 'Monstruos';
  const kindTxt = { crystal: 'Ataque al Cristal Ctónico', subdue: 'Intento de someter', ranged: 'Combate a distancia', beast: 'Combate contra el Mal Despertado', combat: 'Combate' }[lf.kind] || 'Combate';
  if (!human) { UI.toast(kindTxt + ': ' + who(lf.attOwner) + (lf.attWon ? ' vence' : ' pierde') + '.', 3500); return false; }
  UI.modal('<h2>' + kindTxt + '</h2><div class="fight"><div class="side"><b>Atacante · ' + esc(who(lf.attOwner)) + '</b><small>' + names(lf.attNames) + '</small></div><div></div><div class="side"><b>Defensor · ' + esc(who(lf.defOwner)) + '</b><small>' + names(lf.defNames) + '</small></div></div>' + rows + '<h2 class="' + (lf.attWon ? 'win' : 'lose') + '">' + (lf.attWon ? 'Vence el atacante' : 'Vence el defensor') + '</h2><div class="row"><button class="btn pri" data-close>Continuar</button></div>');
  return true;
};

/* ---------- dock ---------- */
UI.renderTop = function () {
  const S = UI.S; if (!S) return; const T = S.track; const total = T.reveal + T.lap; const pct = Math.min(100, S.eye / total * 100);
  const act = S.players[S.turn]; const st = S.aw.st === 'hidden' ? 'Mal oculto' : S.aw.st === 'revealed' ? 'Revelado: ' + CE.awName(S).split(' ').slice(0, 3).join(' ') : '¡DESPIERTO!';
  $('#top').innerHTML = '<button class="iconbtn" data-t="menu" title="Menú">☰</button><span class="dot" style="background:' + UI.col[S.turn] + '"></span><span class="who">' + esc(act.name) + '<span class="muted hide-s"> · ciclo ' + S.cycle + '</span></span>' +
    '<div class="track" data-t="aw" title="Ojo de Sangre"><i style="width:' + pct + '%"></i><b style="left:' + (T.reveal / total * 100) + '%"></b><b style="left:' + (T.awaken / total * 100) + '%;background:var(--ember)"></b><span>OJO ' + S.eye + '/' + total + '</span></div><span class="pill hide-s" data-t="aw" style="' + (S.aw.st === 'awake' ? 'border-color:var(--blood);color:#ff8a8a' : '') + '">' + st + '</span>' +
    '<button class="iconbtn" data-t="log" title="Historial y repeticiones">☷</button><button class="iconbtn" data-t="more" title="Más">⋯</button>';
  on($('#top'), '[data-t]', el => { const t = el.dataset.t; if (t === 'menu') UI.pauseMenu(); if (t === 'more') UI.moreMenu(); if (t === 'aw') UI.awModal(); if (t === 'log') UI.logModal(); if (t === 'faq') { UI.faqArm = !UI.faqArm; el.style.borderColor = UI.faqArm ? 'var(--ember)' : ''; UI.toast(UI.faqArm ? 'FAQ activado: elige una acción y verás sus reglas antes de ejecutarla' : 'FAQ desactivado'); }
    if (t === 'tokens') { UI.hideTokens = !UI.hideTokens; el.style.borderColor = UI.hideTokens ? 'var(--ember)' : ''; UI.toast(UI.hideTokens ? 'Mapa sin fichas' : 'Fichas visibles'); UI.refresh(); }
    if (t === 'rlist') UI.rivalList();
    if (t === 'rival') { UI.showRival = !UI.showRival; UI.toast(UI.showRival ? 'Jugadas del rival sombreadas' : 'Sombreado oculto'); UI.refresh(); } if (t === 'fit') { UI.fit(); } });
};
UI.buildTools = function () { $('#tools').innerHTML = '<button class="iconbtn" data-z="1">＋</button><button class="iconbtn" data-z="-1">－</button><button class="iconbtn" data-z="u" title="Deshacer">↶</button>'; on($('#tools'), '[data-z]', el => { if (el.dataset.z === 'u') UI.doUndo(); else { UI.cam.z = Math.max(.25, Math.min(3.5, UI.cam.z * (el.dataset.z === '1' ? 1.25 : .8))); UI.dirty = true; } }); };
const groupMinis = (S, g, sel) => CE.creatures(S, g).map(u => '<div class="mini ' + (sel && sel.cards.includes(u) ? 'sel ' : '') + (S.cards[u].ac ? 'ac' : '') + '" data-u="' + u + '" ' + cardImg(S, u) + ' title="' + esc(CE.def(S, u).name) + '"></div>').join('') + CE.items(S, g).map(u => '<div class="mini" data-u="' + u + '" style="background-image:url(' + UI.cardUrl(S, u) + ');opacity:.85;outline:1px dashed var(--dim)" title="' + esc(CE.def(S, u).name) + '"></div>').join('');
UI.renderDock = function () {
  const S = UI.S, el = $('#dock'); if (!S) return;
  const actor = AI.actor(S); const P = S.players[actor];
  if (S.over) { el.innerHTML = ''; return; }
  if (UI.cfg.mode === 'net' && actor !== UI.cfg.seat) return UI.netDock(el);
  if (P.ai) { el.innerHTML = '<div class="row sp"><span class="pill">🤖 ' + esc(P.name) + ' está jugando' + (UI.lastAI ? ' · ' + UI.actTxt(UI.lastAI) : '') + '</span><div class="row"><button class="btn sm" id="ff">' + (UI.fast ? 'Velocidad normal' : 'Acelerar') + '</button></div></div>'; $('#ff').onclick = () => { UI.fast = !UI.fast; UI.renderDock(); }; return; }
  const pd = S.pend;
  if (pd && pd.t === 'place') {
    el.innerHTML = '<div class="row sp"><div><b>Loseta: ' + esc(pd.name) + '</b><div class="muted" style="font-size:13px">' + esc(pd.text || '') + '</div></div><div class="row"><button class="btn sm" id="gp">‹</button><span class="pill">' + (UI.ghostI + 1) + ' / ' + pd.opts.length + '</span><button class="btn sm" id="gn">›</button><button class="btn pri" id="gok">Colocar</button></div></div>';
    $('#gp').onclick = () => { UI.ghostI--; UI.updGhost(); UI.centerOn(UI.ghost[0]); }; $('#gn').onclick = () => { UI.ghostI++; UI.updGhost(); UI.centerOn(UI.ghost[0]); };
    $('#gok').onclick = () => { const i = UI.ghostI; UI.ghost = null; UI.act({ a: 'place', idx: i }); }; return;
  }
  if (pd) { el.innerHTML = '<div class="muted">Resuelve la decisión pendiente…</div>'; return; }
  const myTurn = actor === S.turn; if (!myTurn) return;
  const grps = CE.playerGroups(S, S.turn).sort((a, b) => (a.slot === 'N' ? 0 : 1) - (b.slot === 'N' ? 0 : 1) || (a.slot || '').localeCompare(b.slot || ''));
  const sg = UI.selGroup(); const N = grps.find(g => g.slot === 'N');
  let L = []; try { L = CE.legal(S); } catch (e) { }
  let h = '';
  const phase = S.ph === 'adj' ? '<span class="pill" style="border-color:var(--blood)">1 · Combate obligatorio</span>' : '<span class="pill">3 · Acciones</span>';
  h += '<div class="row sp">' + phase + '<span class="pill">Mano: ' + P.hand.length + '</span>' + (N ? '<span class="pill" title="Recursos del grupo del nigromante y escuadras adyacentes">' + resBadge(CE.poolRes(S, N).res) + '</span>' : '') + '<div class="row">' + (S.ph === 'sq' ? '<button class="btn sm" id="pass">Pasar/Dar</button><button class="btn pri sm" id="end">Fin de turno</button>' : '') + '</div></div>';
  h += '<div class="sq">' + grps.map(g => '<div class="sqc ' + (sg && sg.id === g.id ? 'on ' : '') + (CE.creatures(S, g).every(u => S.cards[u].ac) ? 'done' : '') + '" data-g="' + g.id + '"><span class="tag" style="color:' + UI.col[g.owner] + '">' + g.slot + '</span>' + CE.creatures(S, g).map(u => '<div class="mini" ' + cardImg(S, u) + '></div>').join('') + '<span class="res">' + (g.res[0] || g.res[1] || g.res[2] ? [0, 1, 2].filter(i => g.res[i]).map(i => '<i style="color:' + RCOL[i] + '">' + g.res[i] + RICON[i] + '</i>').join('') : '') + '</span></div>').join('') + '</div>';
  if (sg) {
    const cr = CE.creatures(S, sg); const rate = CE.squadMove(S, sg);
    h += '<div class="box" style="padding:8px"><div class="row sp"><b>Escuadra ' + sg.slot + '</b><span class="muted">Movimiento disponible: ' + rate + ' · toca cartas para mover solo algunas</span></div><div class="sq">' + groupMinis(S, sg, UI.sel) + '</div><div class="row">';
    L.filter(a => a.a === 'dig' && a.g === sg.id).forEach(a => { h += '<button class="btn sm" data-a=\'' + JSON.stringify(a) + '\'>' + (sg.dig ? 'Seguir ' : '') + (a.mode === 'clear' ? '⛏ Despejar cadáver' : a.mode === 'excavate' ? '⛏ Excavar' : '▼ Derrumbar') + '</button>'; });
    L.filter(a => a.a === 'crystal' && a.g === sg.id).forEach(a => h += '<button class="btn sm pri" data-a=\'' + JSON.stringify(a) + '\'>💎 Atacar Cristal</button>');
    const seen = new Set(); L.filter(a => (a.a === 'attack' || a.a === 'hire') && (a.a === 'hire' ? a.g === sg.id : a.atk[0] === sg.id)).forEach(a => {
      const tg = S.groups[a.tgt]; const nm = tg.beast ? CE.DEFS['beast_' + tg.beast].name : tg.owner >= 0 ? 'enemigo' : tg.prot ? 'Protector' : 'monstruos';
      let odds = ''; if (a.a === 'attack' && a.atk.length) { try { odds = ' ' + Math.round(AI.odds(S, a.atk, a.tgt, a.kind) * 100) + '%'; } catch (e) { } }
      const lbl = a.a === 'hire' ? 'Contratar ' + (a.u != null ? CE.def(S, a.u).name : nm) + ' (' + costTxt(a.u != null ? (CE.def(S, a.u).cost || [0, 0, 0]) : CE.hireCost(S, tg)).replace(/<[^>]+>/g, '') + ')' : a.kind === 'subdue' ? 'Someter ' + nm + odds : a.kind === 'ranged' ? '🏹 Disparar a ' + nm + odds : (a.atk.length > 1 ? '⚔ Atacar + ' + (a.atk.length - 1) + ' flanqueo ' : '⚔ Atacar ' + nm) + odds;
      h += '<button class="btn sm" data-a=\'' + JSON.stringify(a) + '\' data-hl="' + tg.pos + '">' + lbl + '</button>';
    });
    L.filter(a => a.a === 'ability' && a.tele).forEach(a => { h += '<button class="btn sm pri" id="tele">Teletransportarse (5 casillas) · 1 vez por partida</button>'; });
    L.filter(a => a.a === 'ability' && a.split).forEach(a => { h += '<button class="btn sm pri" data-a=\'{"a":"ability"}\'>Dividir al Mago Negro · 1 vez por partida</button>'; });
    L.filter(a => a.a === 'ability' && !a.tele && !a.split).forEach(a => { const tg = a.t ? S.groups[a.t] : null; h += '<button class="btn sm pri" data-a=\'' + JSON.stringify({ a: 'ability', t: a.t }) + '\'>' + (a.t ? 'Seducir escuadra enemiga (' + (tg && tg.slot) + ')' : 'Destruir todo a 1 casilla') + ' · 1 vez por partida</button>'; });
    L.filter(a => ['kneel', 'goatfight'].includes(a.a)).forEach(a => { h += '<button class="btn sm pri" data-a=\'' + JSON.stringify(a) + '\'>' + (a.a === 'kneel' ? 'Arrodillarse ante el Cabrón' : 'Combatir al Cabrón') + '</button>'; });
    if (L.some(a => a.a === 'bathe')) h += '<button class="btn sm pri" id="bathe">Bañar a la Estatua</button>';
    if (sg.slot === 'N' && L.some(a => a.a === 'secondary')) h += '<button class="btn sm" id="sec">Meditar (Conj. secundaria)</button>';
    if (sg.dig) h += '<button class="btn sm ghost" data-a=\'{"a":"digx","g":' + sg.id + '}\'>Abandonar excavación</button>';
    h += '</div></div>';
  }
  if (S.ph === 'sq') {
    h += '<div class="hand">' + P.hand.map(u => { const d = CE.def(S, u); const ds = CE.invokeDests(S, S.turn, u); const ok = ds.length && N && ['creature', 'item', 'spell', 'trinket'].includes(d.kind); return '<div class="hc ' + (ok ? 'ok' : 'no') + '" data-h="' + u + '" style="background-image:url(' + UI.cardUrl(S, u) + ')"><u>' + costTxt(d.cost).replace(/<[^>]+>/g, '') + '</u><em>' + esc(d.name) + '</em></div>'; }).join('') + (P.hand.length ? '' : '<span class="muted">Sin cartas en la mano</span>') + '</div>';
  }
  el.innerHTML = h;
  on(el, '[data-g]', b => UI.select(+b.dataset.g));
  on(el, '[data-a]', b => { const a = JSON.parse(b.dataset.a); UI.act(a); });
  el.querySelectorAll('[data-hl]').forEach(b => { b.onmouseenter = () => { UI.hl = [{ k: b.dataset.hl, c: 'rgba(255,82,82,.3)', s: '#ff5252' }]; UI.dirty = true; }; });
  on(el, '.sq .mini[data-u]', (m) => { const u = +m.dataset.u; if (UI.sel && CE.isCreature(S, u)) { const i = UI.sel.cards.indexOf(u); if (i >= 0) UI.sel.cards.splice(i, 1); else UI.sel.cards.push(u); UI.computeSel(); UI.refresh(); } else UI.cardModal(u); });
  on(el, '[data-h]', b => UI.handCard(+b.dataset.h));
  if ($('#end')) $('#end').onclick = () => UI.confirmEnd();
  if ($('#pass')) $('#pass').onclick = () => UI.passModal();
  if ($('#tele')) $('#tele').onclick = () => { const N = CE.playerGroups(S, S.turn).find(x => x.slot === 'N'); UI.ctx = { t: 'tele' }; UI.sel = null; UI.reach = null; UI.hl = CE.teleCells(S, S.turn, N).map(k => ({ k, c: 'rgba(169,139,232,.3)', s: '#a98be8' })); UI.hint('Toca la casilla de destino del teletransporte'); UI.refresh(); };
  if ($('#sec')) $('#sec').onclick = () => UI.secModal();
  if ($('#bathe')) $('#bathe').onclick = () => UI.batheModal();
};
UI.actTxt = (a) => ({ move: 'mueve', attack: 'ataca', invoke: 'invoca', dig: 'excava', end: 'termina', draw: 'roba carta', keep: 'conserva', disc: 'descarta', secondary: 'medita', hire: 'contrata', crystal: 'ataca el cristal', step: 'avanza', place: 'coloca loseta', attr: 'elige atributo' }[a.a] || a.a);
UI.confirmEnd = function () {
  const S = UI.S; const left = CE.playerGroups(S, S.turn).filter(g => CE.canAct(S, g) && CE.squadMove(S, g) > 0).length;
  UI.modal('<h2>¿Terminar el turno?</h2><p class="muted">' + (left ? 'Aún tienes ' + left + ' escuadra(s) que pueden moverse o actuar.' : 'Pasarán a resolverse los eventos y luego juega el rival.') + '</p><div class="row"><button class="btn pri" id="y">Terminar turno</button><button class="btn" data-close>Seguir</button></div>');
  $('#y').onclick = () => { UI.closeModalSilent(); UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = null; UI.act({ a: 'end' }); };
};
UI.handCard = function (u) {
  const S = UI.S, d = CE.def(S, u), N = CE.playerGroups(S, S.turn).find(g => g.slot === 'N'); const ds = CE.invokeDests(S, S.turn, u); const pay = !!N;
  const m = UI.modal(UI.cardHtml(S, u) + '<div class="row" style="justify-content:center">' + (S.opts.adv && S.ph === 'sq' && 'bcsa'.includes(d.deck || 'x') && d.kind !== 'event' && !S.players[S.turn].ai ? '<button class="btn" id="dsr">Descartar por recurso</button>' : '') + (['creature', 'item', 'spell', 'trinket'].includes(d.kind) ? '<button class="btn pri" id="inv" ' + (ds.length && pay ? '' : 'disabled') + '>Invocar</button>' : '') + '<button class="btn" data-close>Cerrar</button></div>' + (!pay && ['creature', 'item', 'spell', 'trinket'].includes(d.kind) ? '<div class="muted" style="text-align:center">Faltan recursos en tu escuadra N y las adyacentes (coste ' + costTxt(d.cost).replace(/<[^>]+>/g, '') + ').</div>' : (!ds.length ? '<div class="muted" style="text-align:center">No hay sitio: libera espacio en la escuadra N, una adyacente o una escuadra libre.</div>' : '')), { dismiss: true });
  if ($('#dsr')) $('#dsr').onclick = () => { UI.closeModalSilent(); if (d.deck === 'a') UI.modal('<h2>Descartar por un recurso</h2><div class="row">' + [0, 1, 2].map(r => '<button class="btn pri" data-r="' + r + '">' + RICON[r] + ' ' + RNAME[r] + '</button>').join('') + '</div><div class="row"><button class="btn" data-close>Cancelar</button></div>', { dismiss: true, on: (mm) => on(mm, '[data-r]', (b) => { UI.closeModalSilent(); UI.act({ a: 'discardRes', u, res: +b.dataset.r }); }) }); else UI.act({ a: 'discardRes', u }); };
  if ($('#inv')) $('#inv').onclick = () => {
    UI.closeModalSilent(); UI.ctx = { t: 'inv', u, dests: ds };
    UI.hl = ds.map(x => ({ k: x.k === 'new' ? x.pos : S.groups[x.g].pos, c: 'rgba(169,139,232,.35)', s: '#a98be8' })); UI.reach = null; UI.centerOn(S.groups[N.id].pos); UI.hint('Elige dónde aparece «' + d.name + '»: tu nigromante, una escuadra adyacente o una casilla libre'); UI.refresh();
  };
};
UI.cardHtml = function (S, u) {
  const d = CE.def(S, u); const impl = IMPL[d.impl || CE.fxImpl(d)] || IMPL.stat;
  return '<h2>' + esc(d.name) + '<span class="badge ' + impl[0] + '">' + impl[1] + '</span></h2><div class="bigcard" style="background-image:url(' + UI.cardUrl(S, u) + ')"></div>' + (d.a ? '<div class="stats">' + d.a.map((v, i) => '<span>' + v + '<small>' + ['Fuer', 'Espe', 'Esqu', 'Sed', 'Armd', 'Arma'][i] + '</small></span>').join('') + '</div>' : '') + '<div class="muted" style="font-size:13px">' + esc(d.text || '') + '</div>' + (d.cost && (d.cost[0] || d.cost[1] || d.cost[2]) ? '<div>Coste: ' + costTxt(d.cost) + '</div>' : '');
};
UI.cardModal = function (u) {
  const S = UI.S, d = CE.def(S, u); const g = Object.values(S.groups).find(x => x.cards.includes(u)); const mine = g && g.owner === S.turn && !S.players[S.turn].ai;
  const m = UI.modal(UI.cardHtml(S, u) + '<div class="row" style="justify-content:center">' + (mine && S.ph === 'sq' && S.opts.adv && CE.isCreature(S, u) && d.kind !== 'necro' ? '<button class="btn sm" id="sac">Sacrificar (ganas su coste)</button><button class="btn sm" id="aba">Abandonar</button>' : '') + (mine && S.ph === 'sq' && ((d.kind === 'item' && CE.ITEMUSE.test(d.name)) || CE.ACTUSE.test(d.name)) ? '<button class="btn sm pri" id="usi">' + (CE.ACTUSE.test(d.name) ? (/^(harbiter|altar)/i.test(d.name) ? 'Producir (usa la acción)' : 'Usar habilidad') : 'Usar objeto') + '</button>' : '') + (mine && S.ph === 'sq' && !CE.isCreature(S, u) ? '<button class="btn sm" id="drp">Soltar objeto</button>' + '' + (mine && S.ph === 'sq' && /^(demonic duplication|freeze|banishment|curse of ancient|corrosive spray|demon follower|collapse|chaotic collapse|controlled collapse|enhanced expedition|insidious excavation|sap strength|black death|mind control|override lord|peon mind|chain lightning)/i.test(d.name) ? '<button class="btn sm pri" id="cst">Lanzar hechizo</button>' : '') : '') + (mine && S.ph === 'sq' && /^iron gate/i.test(d.name) && g && CE.gateCells(S, g).length ? '<button class="btn sm pri" id="gtp">Colocar puerta</button>' : '') + '<button class="btn" data-close>Cerrar</button></div>', { dismiss: true });
  if ($('#sac')) $('#sac').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'sac', u }); };
  if ($('#aba')) $('#aba').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'abandon', g: g.id, u }); };
  if ($('#usi')) $('#usi').onclick = () => { UI.closeModalSilent(); if (/^floating eye/i.test(d.name)) return UI.eyeStart({ t: 'eyeDep', g: g.id, u }, CE.eyeCells(S, g.pos)); if (/^magnetic rune stone/i.test(d.name)) { const ts = CE.magnetTargets(S, g); if (!ts.length || S.cards[u].usedT === S.turnNo) return UI.toast && UI.toast('No hay escuadra enemiga a alcance (5) o ya la usaste este turno.'); UI.eyeStart({ t: 'magT', g: g.id, u }, ts.map(o => o.pos)); return UI.hint('Magnetic Rune Stone: toca la escuadra enemiga que quieres mover'); } UI.act({ a: 'use', g: g.id, u }); };
  if ($('#cst')) $('#cst').onclick = () => { UI.closeModalSilent();
    if (/^chain lightning/i.test(d.name)) {
      const m0 = UI.modal('<h2>Chain Lightning</h2><p class="muted" style="font-size:13px">Ataca 6 casillas enlazadas a partir de una casilla adyacente a tu escuadra. Puedes trazar tú el camino o dejar que la app elija el mejor.</p><div class="row" style="flex-wrap:wrap"><button class="btn pri" id="clm">Trazar el camino</button><button class="btn" id="cla">Camino automático</button><button class="btn" id="clx">Cancelar</button></div>');
      m0.querySelector('#clm').onclick = () => { UI.closeModalSilent(); UI.chainStart(g, u); };
      m0.querySelector('#cla').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'cast', g: g.id, u }); };
      m0.querySelector('#clx').onclick = () => UI.closeModalSilent(); return; }
    const lich = /^(mind control|override lord|peon mind)/i.test(d.name) ? Object.values(S.groups).filter(o => o.owner >= 0 && o.owner !== g.owner && o.pos && CE.lich(S, o) && CE.dist(o.pos, g.pos) <= 5) : [];
    if (!lich.length) return UI.act({ a: 'cast', g: g.id, u });
    const m = UI.modal('<h2>' + esc(d.name) + '</h2><p class="muted" style="font-size:13px">Hay un <b>Lich Knight</b> a tu alcance: refleja cualquier hechizo contra la escuadra que lo lanza. ¿Quieres que la app elija el mejor objetivo o apuntar a su escuadra a propósito (el hechizo se reflejará contra ti)?</p><div class="row" style="flex-wrap:wrap"><button class="btn pri" id="lt0">Objetivo automático</button>' + lich.map(o => '<button class="btn" data-lt="' + o.id + '">Apuntar al Lich Knight de ' + esc(S.players[o.owner].name) + ' (' + esc(o.slot || '?') + ')</button>').join('') + '<button class="btn" id="ltx">Cancelar</button></div>');
    m.querySelector('#lt0').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'cast', g: g.id, u }); };
    m.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act({ a: 'cast', g: g.id, u, tg: +b.dataset.lt }); });
    m.querySelector('#ltx').onclick = () => UI.closeModalSilent(); };
  if ($('#gtp')) $('#gtp').onclick = () => { UI.closeModalSilent(); UI.eyeStart({ t: 'gateP', g: g.id, u }, CE.gateCells(S, g)); UI.hint('Iron Gate: toca la casilla adyacente donde colocar la puerta'); };
  if ($('#drp')) $('#drp').onclick = () => { UI.closeModalSilent(); UI.act({ a: 'dropItem', g: g.id, u }); };
};
UI.inspectGroup = function (g) {
  const S = UI.S; UI.modal('<h2>' + (g.owner >= 0 ? 'Escuadra ' + g.slot : 'Monstruos errantes') + '</h2><div class="cardgrid">' + g.cards.map(u => '<div class="cg" data-u="' + u + '" ' + cardImg(S, u) + '></div>').join('') + '</div>' + resBadge(g.res) + '<div class="row"><button class="btn" data-close>Cerrar</button></div>', { dismiss: true });
  on($('#modal'), '.cg', el => UI.cardModal(+el.dataset.u));
};
UI.inspectHex = function (k) {
  const S = UI.S; const gs = CE.groupsAt(S, k); const f = S.floor[k]; const h = S.map.h[k] || {};
  if (gs.length === 1) return UI.inspectGroup(gs[0]);
  if (!gs.length && !f) return;
  UI.modal('<h2>Casilla ' + k + '</h2>' + gs.map(g => '<div class="cardgrid">' + g.cards.map(u => '<div class="cg" ' + cardImg(S, u) + '></div>').join('') + '</div>').join('') + (f ? resBadge(f.res) + '<div class="cardgrid">' + f.cards.map(u => '<div class="cg" ' + cardImg(S, u) + '></div>').join('') + '</div>' : '') + '<div class="row"><button class="btn" data-close>Cerrar</button></div>', { dismiss: true });
};
UI.targetPanel = function (foe, sg) {
  const S = UI.S; const L = CE.legal(S).filter(a => (a.a === 'attack' && a.tgt === foe.id) || (a.a === 'hire' && a.tgt === foe.id));
  const nm = foe.beast ? CE.DEFS['beast_' + foe.beast].name : foe.owner >= 0 ? 'Escuadra de ' + S.players[foe.owner].name : foe.prot ? 'Protector' : 'Monstruos errantes';
  let h = '<h2>' + esc(nm) + '</h2><div class="cardgrid">' + foe.cards.map(u => '<div class="cg" data-u="' + u + '" ' + cardImg(S, u) + '></div>').join('') + '</div>';
  const mine = L.filter(a => !sg || (a.a === 'attack' ? a.atk[0] === sg.id : a.g === sg.id));
  if (!mine.length) h += '<p class="muted">Ninguna de tus escuadras puede atacar esto ahora. Acércate (te detendrás junto al enemigo) o usa ataque a distancia.</p>';
  h += '<div class="row">' + mine.map(a => { let o = ''; if (a.a === 'attack') { try { o = ' ' + Math.round(AI.odds(S, a.atk, a.tgt, a.kind) * 100) + '%'; } catch (e) { } } const lbl = a.a === 'hire' ? 'Contratar' : a.kind === 'subdue' ? 'Someter' : a.kind === 'ranged' ? 'Disparar' : a.atk.length > 1 ? 'Atacar con flanqueo' : 'Atacar'; return '<button class="btn pri" data-a=\'' + JSON.stringify(a) + '\'>' + lbl + o + '</button>'; }).join('') + '<button class="btn" data-close>Cerrar</button></div>';
  const m = UI.modal(h, { dismiss: true });
  on(m, '[data-a]', b => { UI.closeModalSilent(); UI.act(JSON.parse(b.dataset.a)); });
  on(m, '.cg', el => UI.cardModal(+el.dataset.u));
};
UI.secModal = function () { UI.modal('<h2>Conjuración secundaria</h2><p class="muted">Si el nigromante no se mueve, roba cartas de un mazo hasta obtener una criatura, objeto o hechizo (los Eventos se guardan). Debes conservarla.</p><div class="deckrow">' + DECKS.map(d => '<div class="deck"><div class="back" style="background-image:url(' + UI.asset('img/ui/back_' + d + '.webp') + ')"></div><b>' + DNAME[d] + '</b><button class="btn sm pri" data-d="' + d + '">Robar</button></div>').join('') + '</div><button class="btn" data-close>Cancelar</button>'); on($('#modal'), '[data-d]', b => { UI.closeModalSilent(); UI.act({ a: 'secondary', deck: b.dataset.d }); }); };
UI.batheModal = function () { UI.modal('<h2>Bañar a la Estatua</h2><p class="muted">Gasta 6 puntos de muerte. Sus ojos disparan (alcance 8) a la primera escuadra en la dirección elegida.</p><div class="ring">' + ['E', 'SE', 'SO', 'O', 'NO', 'NE'].map((n, i) => '<button data-d="' + i + '" class="ok">' + n + '</button>').join('') + '</div><button class="btn" data-close>Cancelar</button>'); on($('#modal'), '[data-d]', b => { UI.closeModalSilent(); UI.act({ a: 'bathe', dir: +b.dataset.d }); }); };
UI.passModal = function () {
  const S = UI.S; const gs = CE.playerGroups(S, S.turn); const pairs = []; gs.forEach(a => gs.forEach(b => { if (a.id !== b.id && CE.isAdj(a.pos, b.pos)) pairs.push([a, b]); }));
  if (!pairs.length) { UI.toast('No hay escuadras adyacentes entre sí'); return; }
  const m = UI.modal('<h2>Pasar recursos y objetos</h2><p class="muted">Entre escuadras adyacentes. El nigromante puede invocar con los recursos de las escuadras que lo rodean sin pasarlos antes.</p>' + pairs.map(([a, b]) => '<div class="box"><b>' + a.slot + ' → ' + b.slot + '</b><div class="row">' + [0, 1, 2].filter(i => a.res[i]).map(i => '<button class="btn sm" data-f="' + a.id + '" data-t="' + b.id + '" data-i="' + i + '" style="color:' + RCOL[i] + '">1 ' + RICON[i] + ' (de ' + a.res[i] + ')</button><button class="btn sm" data-f="' + a.id + '" data-t="' + b.id + '" data-i="' + i + '" data-all="1" style="color:' + RCOL[i] + '">Todo ' + RICON[i] + '</button>').join('') + CE.items(S, a).map(u => '<button class="btn sm" data-f="' + a.id + '" data-t="' + b.id + '" data-u="' + u + '">' + esc(CE.def(S, u).name) + '</button>').join('') + '</div></div>').join('') + '<button class="btn" data-close>Cerrar</button>', { cls: '' });
  on(m, '[data-f]', b => { const f = S.groups[+b.dataset.f]; let a; if (b.dataset.u) a = { a: 'giveItem', from: f.id, to: +b.dataset.t, u: +b.dataset.u }; else { const r = [0, 0, 0]; r[+b.dataset.i] = b.dataset.all ? f.res[+b.dataset.i] : 1; a = { a: 'pass', from: f.id, to: +b.dataset.t, r }; } UI.closeModalSilent(); if (!UI.act(a)) UI.passModal(); });
};

/* ---------- side log ---------- */
UI.logHtml = function (n) {
  const S = UI.S; const items = S.log.slice(-(n || 120)).map((l, i) => ({ l, i })).reverse();
  return '<div class="logl">' + items.map(({ l }) => l.start ? '<div class="turn p' + l.p + '">' + esc(l.m) + '</div>' : '<div class="p' + l.p + '" ' + (l.shade ? 'data-sh=\'' + JSON.stringify(l.shade) + '\' style="cursor:pointer"' : '') + '>' + esc(l.m) + '</div>').join('') + '</div>';
};
UI.renderSide = function () {
  if (!UI.S || getComputedStyle($('#side')).display === 'none') return;
  const S = UI.S; const aw = S.aw;
  $('#side').innerHTML = '<div class="box" style="margin-bottom:10px"><h3>Mal del Despertar</h3>' + (aw.st === 'hidden' ? '<div class="row"><div class="mini" style="width:44px;height:62px;background-image:url(' + UI.asset('img/ui/back_e.webp') + ')"></div><span class="muted">Oculto. Se revela con el Ojo en ' + S.track.reveal + ' y despierta en ' + S.track.awaken + '.</span></div>' : '<div class="row"><div class="mini" style="width:44px;height:62px;background-image:url(' + UI.asset('img/' + AWID[aw.k] + '.webp') + ')"></div><span><b>' + esc(CE.awName(S)) + '</b><br><span class="muted" style="font-size:13px">' + esc(AWTXT[aw.k]) + '</span></span></div>') + '</div>' +
    '<div class="box" style="margin-bottom:10px"><h3>Marcador</h3>' + S.players.map((p, i) => '<div class="row sp"><span><span class="dot" style="background:' + UI.col[i] + '"></span> ' + esc(p.name) + (p.alive ? '' : ' ✝') + (S.first === i ? ' <img src="' + UI.asset('img/m/first.webp') + '" alt="primer jugador" title="Primer jugador" style="height:20px;vertical-align:middle;border-radius:50%">' : '') + '</span><span class="muted">muerte enemiga ' + p.ke + ' · errante ' + p.kw + '</span></div>').join('') + '</div><h3 style="font:700 16px var(--ui);letter-spacing:.08em;text-transform:uppercase">Historial</h3>' + UI.logHtml(150);
  on($('#side'), '[data-sh]', el => { const sh = JSON.parse(el.dataset.sh); UI.hl = sh.map(k => ({ k, c: 'rgba(255,217,160,.3)', s: '#ffd9a0' })); UI.centerOn(sh[sh.length - 1]); UI.dirty = true; });
};
UI.logModal = function () { const m = UI.modal('<h2>Historial</h2>' + UI.logHtml(150) + '<button class="btn" data-close>Cerrar</button>', { dismiss: true }); on(m, '[data-sh]', el => { const sh = JSON.parse(el.dataset.sh); UI.closeModalSilent(); UI.hl = sh.map(k => ({ k, c: 'rgba(255,217,160,.3)', s: '#ffd9a0' })); UI.centerOn(sh[sh.length - 1]); UI.dirty = true; }); };
UI.awModal = function () {
  const S = UI.S, aw = S.aw; UI.modal('<h2>Mal del Despertar</h2>' + (aw.st === 'hidden' ? '<div class="bigcard" style="background-image:url(' + UI.asset('img/ui/back_e.webp') + ')"></div><p class="muted">Boca abajo. Se revela cuando el Ojo de Sangre alcance ' + S.track.reveal + ' (fin del turno) y despierta en ' + S.track.awaken + '. Avanza 1 por cada criatura invocada y 1 al final de cada ciclo. Si llega a ' + (S.track.reveal + S.track.lap) + ' sin que nadie venza al Mal, todos los nigromantes mueren (salvo Emperador y Diosa, que siguen hasta decidir).</p>' : '<div class="bigcard" style="background-image:url(' + UI.asset('img/' + AWID[aw.k] + '.webp') + ')"></div><h2 style="font-size:24px">' + esc(CE.awName(S)) + '</h2><p class="muted">' + esc(AWTXT[aw.k]) + '</p>') + '<button class="btn" data-close>Cerrar</button>', { dismiss: true });
};
UI.pauseMenu = function () {
  const m = UI.modal('<h2>Partida</h2><div class="row"><button class="btn" data-close>Continuar</button><button class="btn" id="tut2">Tutorial</button><button class="btn" id="rl">Reglas</button><button class="btn" id="snd">Sonido: ' + (UI.mute ? 'apagado' : 'activo') + '</button><button class="btn" id="cfm">Confirmar mis acciones: ' + (UI.confirmActs ? 'sí' : 'no') + '</button>' + (UI.cfg.mode === 'net' ? '<button class="btn" id="lvb">Conexión directa ' + (UI.liveOpen && UI.liveOpen() ? '🟢' : '🔌') + '</button>' : '') + '</div><div class="row"><button class="btn" id="mn">Salir al menú</button></div>');
  $('#tut2').onclick = () => UI.tutorial(0); $('#rl').onclick = () => UI.rulesModal(); if ($('#lvb')) $('#lvb').onclick = () => UI.liveModal();
  $('#snd').onclick = () => { UI.mute = !UI.mute; try { localStorage.setItem('ce_mute', UI.mute ? '1' : '0'); } catch (e) { } $('#snd').textContent = 'Sonido: ' + (UI.mute ? 'apagado' : 'activo'); };
  $('#cfm').onclick = () => { UI.confirmActs = !UI.confirmActs; try { localStorage.setItem('ce_confirm', UI.confirmActs ? '1' : '0'); } catch (e) { } $('#cfm').textContent = 'Confirmar mis acciones: ' + (UI.confirmActs ? 'sí' : 'no'); };
  $('#mn').onclick = () => { UI.closeModalSilent(); UI.save(); UI.menu(); };
};

/* ---------- tutorial & rules ---------- */
const TUT = [
  ['El objetivo', 'Eres un nigromante. Gana el último nigromante en pie, o quien conquiste al Mal Despertado que duerme bajo el Foso. Si matan a tu nigromante o destruyen tu Cristal Ctónico (en tu guarida), pierdes.'],
  ['Tu turno', '1 · Combate obligatorio contra enemigos adyacentes. 2 · Conjuración: roba una carta, consérvala o descártala por recursos. 3 · Acciones de escuadra: invocar, mover, excavar, combatir. 4 · Se resuelven los Eventos que robaste.'],
  ['Escuadras', 'Tus criaturas se agrupan en escuadras (N, I–V). Caben 3 pequeñas, o 1 mediana + 1 pequeña, o 1 grande. Toca una escuadra y luego una casilla verde para mover. Toca cartas de la escuadra para mover solo esas.'],
  ['Invocar', 'Solo el nigromante invoca. Toca una carta de tu mano, «Invocar» y elige dónde aparece. Paga con los recursos de su escuadra y de las adyacentes. Cada criatura invocada acerca el Ojo de Sangre al despertar del Mal.'],
  ['Excavar', 'Las criaturas con pala excavan: tres rocas por loseta (más palas, más rápido). Elige dónde encaja la loseta nueva; puede esconder recursos, criaturas o Protectores. En avanzadas también derrumbas túneles.'],
  ['Combate', 'Tres rondas. El atacante elige un atributo, el defensor uno contiguo en el círculo (Fuerza–Especial–Esquiva–Sed de sangre–Armadura–Arma) y el tercero queda forzado. Cada lado suma su valor y un D12. Quien gana dos rondas gana el combate: el perdedor muere.'],
  ['Ver al rival', 'Lo que hizo tu rival en su último turno queda sombreado en el mapa, con flechas de sus movimientos. El ojo 👁 lo oculta o muestra. El historial (☷) permite ir a cada acción.'],
  ['El Mal Despertado', 'Cuando el Ojo llega a la marca de revelación se muestra la carta. Al despertar, cambia las reglas: la Diosa te combate, el Emperador te persigue, el Cabrón embiste, la Estatua guarda sus ojos y el Foso premia al primero que llegue.']
];
UI.tutorial = function (i) {
  const t = TUT[i]; const m = UI.modal('<h2>' + t[0] + '</h2><p>' + t[1] + '</p><div class="row sp"><span class="muted">' + (i + 1) + ' / ' + TUT.length + '</span><div class="row">' + (i ? '<button class="btn" id="pv">Anterior</button>' : '') + (i < TUT.length - 1 ? '<button class="btn pri" id="nx">Siguiente</button>' : '<button class="btn pri" data-close>Entendido</button>') + '</div></div>');
  if ($('#pv')) $('#pv').onclick = () => UI.tutorial(i - 1); if ($('#nx')) $('#nx').onclick = () => UI.tutorial(i + 1);
};
UI.rulesModal = function (focusId) {
  const R = root.CE_RULES || [];
  const body = R.map(c => '<details data-id="' + c.id + '"><summary>' + esc(c.t) + '</summary><div class="rb">' + c.h + '</div></details>').join('');
  const m = UI.modal('<h2>Reglamento</h2><input type="search" id="rsq" class="rules-search" placeholder="Buscar en las reglas (combate, excavar, flanco…)" autocomplete="off"><div class="rules-body" id="rbody">' + body + '<div class="rules-empty" id="rempty" hidden>Sin resultados.</div></div><div class="row"><button class="btn" id="rall">Abrir / cerrar todo</button><button class="btn" data-close>Cerrar</button></div>', { dismiss: true, cls: 'wide' });
  const box = $('#rbody'); const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const clear = () => box.querySelectorAll('mark').forEach(mk => { const p = mk.parentNode; p.replaceChild(document.createTextNode(mk.textContent), mk); p.normalize(); });
  const mark = (el, q) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const hits = []; let n; while ((n = w.nextNode())) { const idx = norm(n.nodeValue).indexOf(q); if (idx >= 0) hits.push([n, idx]); }
    hits.forEach(([n, idx]) => { const r = document.createRange(); r.setStart(n, idx); r.setEnd(n, idx + q.length); const mk = document.createElement('mark'); try { r.surroundContents(mk); } catch (e) { } }); };
  const run = () => { const q = norm($('#rsq').value.trim()); clear(); let any = false;
    box.querySelectorAll('details').forEach(d => { if (!q) { d.hidden = false; return; } const hit = norm(d.textContent).includes(q); d.hidden = !hit; if (hit) { any = true; d.open = true; mark(d.querySelector('.rb'), q); } });
    $('#rempty').hidden = !q || any; };
  $('#rsq').oninput = run;
  $('#rall').onclick = () => { const ds = [...box.querySelectorAll('details')].filter(d => !d.hidden); const open = ds.some(d => !d.open); ds.forEach(d => d.open = open); };
  if (focusId) { const d = box.querySelector('details[data-id="' + focusId + '"]'); if (d) { d.open = true; d.scrollIntoView(); } } else { const d = box.querySelector('details'); if (d) d.open = true; }
};


/* ---------- game over & learning ---------- */
UI.gameOver = function () {
  const S = UI.S; if (UI.overShown) return; UI.overShown = true; const o = S.over; UI.snd('win');
  const human = S.players.findIndex(p => !p.ai);
  const WH = { last: 'por ser el último nigromante en pie', pit: 'al saltar al Foso de la Sombra Infinita', bitch: 'al derrotar a la Maldita Diosa', goat: 'al matar al Cabrón', goatblessing: 'con la bendición del Cabrón', emperor: 'al matar al Emperador', eyes: 'al devolver los Ojos a su Cristal', doom: 'nadie: el Ojo de Sangre completó su vuelta y todos los nigromantes perecen' };
  const txt = o.winner == null ? 'Todos los nigromantes han muerto.' : '¡Gana ' + esc(S.players[o.winner].name) + ' ' + WH[o.why] + '!';
  // learning from the finished game
  try { AI.opp.finish(); } catch (e) { }
  if (UI.cfg.mode === 'ai' && UI.mems && Object.keys(UI.mems).length) { let ln = 0; Object.keys(UI.mems).forEach(k => { const ai = +k; if (!UI.mems[k].length) return; const r = o.winner == null ? 0 : (o.winner === ai ? 1 : -1); AI.W = AI.learn(AI.W, UI.mems[k], r, .03 / Math.sqrt(Object.keys(UI.mems).length)); ln++; }); AI.save(AI.W); try { localStorage.setItem('ce_ai_n', (+localStorage.getItem('ce_ai_n') || 0) + 1); } catch (e) { } }
  if (UI.cfg && UI.cfg.gid) UI.deleteSave(UI.cfg.gid);
  UI.modal('<h2>Fin de la partida</h2><p style="font-size:18px">' + txt + '</p><p class="muted">Ciclo ' + S.cycle + ' · Ojo de Sangre ' + S.eye + ' · ' + S.players.map(p => p.name + ': ' + p.ke + ' puntos de muerte').join(' · ') + (UI.cfg.mode === 'ai' ? '<br>La IA ha aprendido de esta partida.' : '') + '</p><div class="row"><button class="btn pri" id="again">Nueva partida</button><button class="btn" id="mn2">Menú</button></div>');
  $('#again').onclick = () => { UI.overShown = false; UI.closeModalSilent(); UI.newGame(UI.cfgNew || { mode: UI.cfg.mode, level: UI.cfg.level, adv: true, prot: true, bd: true, name: S.players[human >= 0 ? human : 0].name }); };
  $('#mn2').onclick = () => { UI.overShown = false; UI.closeModalSilent(); UI.menu(); };
};


/* ---------- remote play by code (deterministic replay of actions) ---------- */
const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
UI.copy = function (txt, btn) { const done = () => { if (btn) { const t = btn.textContent; btn.textContent = 'Copiado'; setTimeout(() => btn.textContent = t, 1400); } }; try { navigator.clipboard.writeText(txt).then(done, () => { }); } catch (e) { } };
const netPlayers = (o) => { const n = Math.max(2, Math.min(3, o.n || 2)); const lv = o.level || 2; const ln = AI.LEVELS[lv].name; return Array.from({ length: n }, (_, i) => i === 0 ? { name: o.host || 'Anfitrión', ai: false } : i === 1 ? { name: o.guest || 'Rival', ai: false } : { name: 'IA ' + (i - 1), ai: true, level: lv }); };   // seat 0 = host, seat 1 = guest, seats 2-3 = AIs played by the host
const S0net = () => 1;
UI.netCreate = function (cfg) {
  const seed = (Math.random() * 2e9) | 0; const opt = { seed, long: cfg.long, adv: cfg.adv, prot: cfg.prot, bd: cfg.bd, host: cfg.name, n: cfg.n || 2, level: cfg.level || 2 };
  const S = CE.newGame({ seed, long: cfg.long, players: netPlayers(opt), adv: cfg.adv, prot: cfg.prot, bd: cfg.bd });
  UI.netLog = []; UI.netSent = 0; UI.start(S, { mode: 'net', seat: 0, adv: cfg.adv, opt }, null);
  const code = 'CEJ.' + b64e(opt);
  UI.modal('<h2>Invita a tu rival</h2><p class="muted">Envíale este código (mensaje, correo…). Él elige «Unirme con código» y lo pega. Después os turnáis enviándoos un código corto al terminar cada acción propia: la partida es idéntica en los dos dispositivos.</p><input type="text" id="cd" readonly value="' + code + '"><div class="row"><button class="btn pri" id="cp">Copiar código</button><button class="btn" data-close>Empezar a jugar</button></div>');
  $('#cd').onclick = (e) => e.target.select(); $('#cp').onclick = (e) => UI.copy(code, e.target);
};
UI.netJoinModal = function () {
  const m = UI.modal('<h2>Unirme a una partida</h2><div class="muted">Tu nombre</div><input type="text" id="jn" maxlength="16" value="' + esc((UI.cfgNew && UI.cfgNew.name) || 'Nigromante') + '"><div class="muted">Código de invitación</div><input type="text" id="jc" placeholder="CEJ.…"><div class="row"><button class="btn pri" id="jgo">Unirme</button><button class="btn" data-close>Cancelar</button></div><div class="muted" id="jerr" style="color:var(--bad)"></div>');
  $('#jgo').onclick = () => {
    try {
      const raw = $('#jc').value.trim(); if (!/^CEJ\./.test(raw)) throw 0; const o = b64d(raw.slice(4)); const name = $('#jn').value.trim() || 'Nigromante';
      UI.closeModalSilent();
      const S = CE.newGame({ seed: o.seed, players: netPlayers(Object.assign({}, o, { guest: name })), long: o.long, adv: o.adv, prot: o.prot, bd: o.bd });
      UI.netLog = []; UI.netSent = 0; UI.start(S, { mode: 'net', seat: 1, adv: o.adv, opt: o }, null);
    } catch (e) { $('#jerr').textContent = 'Código no válido.'; }
  };
};
UI.netCode = function () { return 'CEA.' + b64e({ f: UI.netSent, a: UI.netLog.slice(UI.netSent) }); };
UI.netWait = function () {
  const S = UI.S; UI.renderDock(); UI.hint('Esperando a ' + S.players[AI.actor(S)].name + '…');
  if (UI.netLog.length > UI.netSent && UI.netShown !== UI.netLog.length) { UI.netShown = UI.netLog.length; UI.netSendModal(); }
};
UI.netSendModal = function () {
  const code = UI.netCode(); const n = UI.netLog.length - UI.netSent;
  UI.modal('<h2>Envía tu jugada</h2><p class="muted">Copia este código y envíaselo a ' + esc(UI.S.players[UI.cfg.seat === 0 ? S0net() : 0].name) + ' (' + n + ' acciones). Cuando lo pegue, verá todo lo que has hecho.</p><input type="text" id="cd" readonly value="' + code + '"><div class="row"><button class="btn pri" id="cp">Copiar código</button><button class="btn" id="sentok">Ya lo he enviado</button></div>');
  $('#cd').onclick = (e) => e.target.select(); $('#cp').onclick = (e) => UI.copy(code, e.target);
  $('#sentok').onclick = () => { UI.netSent = UI.netLog.length; UI.undo = []; UI.closeModalSilent(); UI.save(); UI.refresh(); UI.hint('Esperando al rival…'); };
};
UI.netDock = function (el) {
  const S = UI.S; const un = UI.netLog.length - UI.netSent;
  el.innerHTML = '<div class="row sp"><span class="pill">⏳ Turno de ' + esc(S.players[AI.actor(S)].name) + '</span>' + (un ? '<button class="btn sm pri" id="rs">Reenviar mi código (' + un + ')</button>' : '') + '<button class="btn sm" id="lvd">Conexión directa ' + (UI.liveOpen && UI.liveOpen() ? '🟢' : '🔌') + '</button></div><div class="muted" style="margin:4px 0">Pega aquí el código que te envíe tu rival:</div><div class="row"><input type="text" id="pc" placeholder="CEA.…" style="flex:1;min-width:140px"><button class="btn pri" id="ap">Aplicar</button></div><div class="muted" id="perr" style="color:var(--bad)"></div>';
  if ($('#rs')) $('#rs').onclick = () => UI.netSendModal(); if ($('#lvd')) $('#lvd').onclick = () => UI.liveModal();
  $('#ap').onclick = () => UI.netApply($('#pc').value.trim());
};
UI.netApply = function (raw) {
  const S = UI.S; const err = (m) => { const e = $('#perr'); if (e) e.textContent = m; UI.toast(m); };
  let o; try { if (!/^CEA\./.test(raw)) throw 0; o = b64d(raw.slice(4)); } catch (e) { return err('Código no válido.'); }
  if (o.f > UI.netLog.length) return err('Falta un código anterior de tu rival.');
  const skip = UI.netLog.length - o.f; const acts = o.a.slice(skip); if (!acts.length) return err('Ese código ya estaba aplicado.');
  if (AI.actor(S) === UI.cfg.seat) return err('Ahora te toca a ti.');
  const snap = CE.clone(S); const n0 = UI.netLog.length; let k = 0;
  for (const a of acts) { const e = CE.apply(S, a); if (e) { UI.S = snap; UI.netLog.length = n0; return err('El código no encaja con tu partida (' + e + ').'); } UI.netLog.push(a); k++; UI.processFx(); if (S.lastFight !== UI.seenFight && S.over) break; }
  UI.netSent = Math.min(UI.netSent, UI.netLog.length); UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = null; UI.undo = [];
  UI.toast('Aplicadas ' + k + ' acciones de tu rival'); UI.save(); UI.refresh(); UI.tick();
};

/* ---------- boot ---------- */
UI.boot = function () {
  CE.loadData(root.CE_DATA); CE.regBeasts();
  AI.memHook = q => (UI.mems = UI.mems || {}, UI.mems[q] = UI.mems[q] || []);
  if (!AI.load()) AI.W = (AI.PRETRAINED && AI.PRETRAINED.length === AI.NAMES.length ? AI.PRETRAINED : AI.DEFAULT).slice();
  UI.initCanvas(); UI.menu();
  document.addEventListener('visibilitychange', () => { UI.dirty = true; });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', UI.boot); else UI.boot();
})(window);

/* list of the rival's last actions; tapping one highlights where it happened */
UI.rivalList = function () {
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const v = UI.rvNow(); const S = UI.S;
  if (!v || !(v.acts && v.acts.length)) { UI.toast('Aún no hay jugadas del rival que mostrar'); return; }
  const rows = v.acts.map((a, i) => '<li class="rl" data-i="' + i + '" style="cursor:pointer;margin:6px 0"><b style="color:' + UI.col[a.p] + '">' + (i + 1) + '.</b> <small style="color:' + UI.col[a.p] + '">' + esc(S.players[a.p].name) + '</small> ' + esc(a.m) + '</li>').join('');
  UI.modal('<h2>Jugadas de los rivales</h2><p class="muted">Toca una jugada para iluminar dónde ocurrió.</p><ol style="list-style:none;padding:0;max-height:55vh;overflow:auto">' + rows + '</ol><div class="row"><button class="btn pri" data-close>Cerrar</button></div>');
  document.querySelectorAll('#modal .rl').forEach(li => li.onclick = () => { const a = v.acts[+li.dataset.i]; UI.rivalFocus = { cells: a.cells, t: performance.now() }; UI.closeModal(); if (a.cells[0]) UI.flashAt(a.cells[0], UI.col[a.p]); UI.dirty = true; });
};

UI.ago = function (ts) { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); if (m < 1) return 'ahora mismo'; if (m < 60) return 'hace ' + m + ' min'; const h = Math.round(m / 60); if (h < 24) return 'hace ' + h + ' h'; const d = Math.round(h / 24); return 'hace ' + d + (d === 1 ? ' día' : ' días'); };
UI.savesBox = function () {
  const ix = UI.saveIdx(); if (!ix.length) return '';
  const e = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return '<div class="box savebox"><h3>Partidas guardadas</h3><div class="svlist">' + ix.map((x, i) => '<div class="svrow' + (i === 0 ? ' last' : '') + '" data-sv="' + x.id + '" role="button" tabindex="0"><div class="svmain"><b>' + e(x.label) + (i === 0 ? ' <span class="svtag">última</span>' : '') + '</b><span class="muted">' + e((x.names || []).join(' vs ')) + ' · Ciclo ' + (x.cycle || 1) + ' · Ojo de Sangre ' + (x.eye || 0) + ' · ' + UI.ago(x.ts) + '</span></div><button class="btn sm pri">Continuar</button><button class="btn sm ghost" data-svx="' + x.id + '" title="Borrar partida">🗑</button></div>').join('') + '</div></div>'; };

/* ---------- double tap: zoom a card / unfold everything on a hex; sliding tokens ---------- */
(function () {
  const $ = q => document.querySelector(q);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // --- card zoom
  UI.zoomCard = function (u) {
    const S = UI.S; if (!S || !S.cards[u]) return; const d = CE.def(S, u);
    let z = $('#zoom'); if (!z) { z = document.createElement('div'); z.id = 'zoom'; document.body.appendChild(z); }
    z.innerHTML = '<div class="zbox"><div class="zimg" style="background-image:url(' + UI.cardUrl(S, u) + ')"></div><div class="zcap"><b>' + esc(d.name) + '</b>' + (d.text ? '<span>' + esc(d.text) + '</span>' : '') + '</div><small>Toca para cerrar</small></div>';
    z.hidden = false; z.onclick = () => { z.hidden = true; z.innerHTML = ''; }; UI.snd && UI.snd('click');
  };
  document.addEventListener('keydown', e => { const z = $('#zoom'); if (z && !z.hidden && e.key === 'Escape') { z.hidden = true; z.innerHTML = ''; } });
  const cm0 = UI.cardModal; UI.cardModal = function (u) { UI.curCard = u; return cm0.apply(this, arguments); };
  let lastCard = null;
  document.addEventListener('click', e => {
    const z = $('#zoom'); if (z && !z.hidden) return;
    const now = performance.now(); const el = e.target.closest && e.target.closest('[data-u],[data-h],.bigcard');
    const key = el ? (el.classList.contains('bigcard') ? UI.curCard : (el.dataset.u != null ? +el.dataset.u : +el.dataset.h)) : null;
    if (lastCard && now - lastCard.t < 420 && (key === lastCard.key || (el && el.classList.contains('bigcard')) || (!el && e.target.closest && e.target.closest('#modal') && UI.curCard === lastCard.key))) { e.stopPropagation(); e.preventDefault(); const u = lastCard.key; lastCard = null; UI.zoomCard(u); return; }
    // a lone tap on the big card in the detail view also enlarges it
    if (el && el.classList.contains('bigcard') && UI.curCard != null) { UI.zoomCard(UI.curCard); lastCard = null; return; }
    lastCard = key != null && !isNaN(key) ? { key, t: now } : null;
  }, true);
  // --- hex breakdown
  UI.hexBreakdown = function (k) {
    const S = UI.S; if (!S) return; const h = S.map.h[k] || {}; const gs = CE.groupsAt(S, k); const f = S.floor[k];
    const where = [h.pit ? 'Foso de la Sombra Infinita' : null, h.lair != null ? 'Guarida de ' + esc((S.players[h.lair] || {}).name) : null, h.crystal != null ? 'Cristal Ctónico de ' + esc((S.players[h.crystal] || {}).name) : null, h.steel ? 'Acero (inexcavable)' : null, h.carcass ? 'Cadáver bloqueando el túnel' : null, !(h.o) ? 'Roca sin excavar' : null].filter(Boolean);
    const res = r => r && (r[0] || r[1] || r[2]) ? '<span class="res"><i>⛏ ' + r[0] + '</i><i>🩸 ' + r[1] + '</i><i>🔥 ' + r[2] + '</i></span>' : '';
    const AT = ['Fue', 'Esp', 'Esq', 'Sed', 'Arm', 'Arm'];
    const row = u => { const d = CE.def(S, u); const st = d.a ? '<span class="hbst">' + d.a.map((v, i) => v + '<small>' + ['Fuer', 'Espe', 'Esqu', 'Sed', 'Armd', 'Arma'][i] + '</small>').join('') + '</span>' : '';
      return '<div class="hbrow"><div class="hbimg" data-u="' + u + '" style="background-image:url(' + UI.cardUrl(S, u) + ')"></div><div class="hbtx"><b>' + esc(d.name) + '</b> <span class="muted">' + esc(d.kind === 'necro' ? 'nigromante' : d.kind === 'creature' ? 'criatura ' + (d.size || '') : d.kind) + (d.move ? ' · mov ' + d.move : '') + '</span>' + st + (d.text ? '<div class="muted hbt">' + esc(d.text) + '</div>' : '') + '</div></div>'; };
    const grp = g => { const who = g.beast ? 'Bestia errante' : g.owner >= 0 ? 'Escuadra ' + esc(g.slot || '') + ' de ' + esc(S.players[g.owner].name) : 'Monstruos errantes'; const fl = [g.trapped ? 'atrapada' : '', g.dig ? 'excavando' : '', g.inert ? 'inerte' : '', g.prot ? 'protector' : ''].filter(Boolean).join(', ');
      return '<section class="hbgrp"><h4>' + who + (fl ? ' <small class="muted">(' + fl + ')</small>' : '') + ' ' + res(g.res) + '</h4>' + g.cards.map(row).join('') + '</section>'; };
    const html = '<h2>Casilla ' + esc(k) + '</h2>' + (where.length ? '<p class="muted">' + where.join(' · ') + '</p>' : '') + (gs.length ? gs.map(grp).join('') : '<p class="muted">Nadie en esta casilla.</p>') +
      (f && (f.cards.length || (f.res && (f.res[0] || f.res[1] || f.res[2]))) ? '<section class="hbgrp"><h4>En el suelo ' + res(f.res) + '</h4>' + f.cards.map(row).join('') + '</section>' : '') + '<p class="muted" style="font-size:12px">Toca una carta para verla; tócala dos veces para ampliarla.</p><div class="row"><button class="btn pri" data-close>Cerrar</button></div>';
    UI.modal(html, { dismiss: true, cls: 'hexbox' });
    document.querySelectorAll('#modal .hbimg').forEach(el => el.onclick = () => UI.cardModal(+el.dataset.u));
  };
  const tap0 = UI.tap; UI.lastTap = null;
  UI.tap = function (k, e) {
    const now = performance.now(), S = UI.S;
    if (UI.hideTokens || !S || !k) return tap0.apply(this, arguments);
    const dbl = UI.lastTap && UI.lastTap.k === k && now - UI.lastTap.t < 380; UI.lastTap = { k, t: now };
    if (dbl && (CE.groupsAt(S, k).length || S.floor[k])) { UI.lastTap = null; UI.hexBreakdown(k); return; }
    return tap0.apply(this, arguments);
  };
  // the first tap may already have opened an inspector that now covers the map: a second tap on it unfolds the hex
  document.addEventListener('click', e => { const m = $('#modal'); if (!m || m.hidden || e.target !== m || !UI.lastTap || performance.now() - UI.lastTap.t > 380) return;
    const k = UI.lastTap.k; UI.lastTap = null; if (!UI.S || !(CE.groupsAt(UI.S, k).length || UI.S.floor[k])) return; e.stopPropagation(); e.preventDefault(); UI.closeModalSilent(); UI.hexBreakdown(k); }, true);
  // --- sliding tokens for every relocation (steps, teleports, mind control…) not already animated by a move event
  UI.posMem = {};
  const pf0 = UI.processFx; UI.processFx = function () {
    const r = pf0.apply(this, arguments); const S = UI.S; if (!S) return r; const now = performance.now(); const cur = {};
    Object.values(S.groups).forEach(g => { cur[g.id] = g.pos; const old = UI.posMem[g.id]; if (old && g.pos && old !== g.pos && !UI.anim.some(a => a.g === g.id)) UI.anim.push({ g: g.id, path: [old, g.pos], t0: now, dur: 360 }); });
    UI.posMem = cur; return r; };
})();

/* ---------- historical record: every action of every player, filterable, with per-player totals ---------- */
(function () {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const KINDS = [['move', /\bmuev|se mueve|teletransporta|paso/i, '🚶', 'Movimientos'], ['inv', /invoca|conjur|medita|roba|conserva/i, '✨', 'Invocaciones y cartas'], ['atk', /ataca|combat|pelea|vence|derrota|muere|mata|somet|dispara|destruye/i, '⚔', 'Combates'], ['dig', /excav|derrumb|colapso|tile|túnel/i, '⛏', 'Excavaciones'], ['use', /lanza|usa|sacrific|contrata|abandon|suelta|da |pasa/i, '✋', 'Otras acciones']];
  const kindOf = m => { for (const k of KINDS) if (k[1].test(m)) return k; return null; };
  UI.logModal = function () {
    const S = UI.S; if (!S) return; const log = S.log || []; let flt = UI.logFlt == null ? -1 : UI.logFlt; let q = '';
    const draw = () => {
      const tot = S.players.map(() => ({ n: 0, k: {} }));
      log.forEach(l => { if (l.start || tot[l.p] == null) return; const t = tot[l.p]; t.n++; const k = kindOf(l.m); if (k) t.k[k[0]] = (t.k[k[0]] || 0) + 1; });
      const tabs = '<div class="seg lgtabs"><button data-f="-1" class="' + (flt === -1 ? 'on' : '') + '">Todos</button>' + S.players.map((p, i) => '<button data-f="' + i + '" class="' + (flt === i ? 'on' : '') + '" style="border-bottom:3px solid ' + UI.col[i] + '">' + esc(p.name) + ' <small>(' + tot[i].n + ')</small></button>').join('') + '</div>';
      const sums = S.players.filter((p, i) => flt === -1 || flt === i).map(p => { const i = S.players.indexOf(p); return '<div class="lgsum"><b style="color:' + UI.col[i] + '">' + esc(p.name) + '</b> ' + KINDS.map(k => '<span title="' + k[3] + '">' + k[2] + ' ' + (tot[i].k[k[0]] || 0) + '</span>').join('') + '</div>'; }).join('');
      const nq = q.toLowerCase(); let html = '', cur = '', shown = 0;
      for (let i = log.length - 1; i >= 0; i--) {   // newest first
        const l = log[i];
        if (l.start) { if (cur && (flt === -1 || l.p === flt) && !nq) { html += cur; } cur = ''; if ((flt === -1 || l.p === flt) && !nq) html += '<div class="lghead" style="border-color:' + UI.col[l.p] + '">' + esc(l.m) + '</div>'; continue; }
        if (flt !== -1 && l.p !== flt) continue; if (nq && !l.m.toLowerCase().includes(nq)) continue;
        const k = kindOf(l.m); shown++;
        html += '<div class="lgrow" ' + (l.shade && l.shade.length ? 'data-sh=\'' + JSON.stringify(l.shade) + '\' style="cursor:pointer;' : 'style="') + 'border-left:3px solid ' + UI.col[l.p] + '"><span class="lgi">' + (k ? k[2] : '·') + '</span><span>' + esc(l.m) + '</span></div>';
      }
      if (!shown) html += '<p class="muted">No hay acciones que mostrar.</p>';
      const m = UI.modal('<h2>Historial de la partida</h2>' + tabs + sums + '<input type="search" id="lgq" class="rules-search" placeholder="Buscar en el historial…" value="' + esc(q) + '" autocomplete="off"><div class="lglist">' + html + '</div><div class="row"><button class="btn pri" data-close>Cerrar</button></div>', { dismiss: true, cls: 'hexbox' });
      m.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { flt = +b.dataset.f; UI.logFlt = flt; draw(); });
      const qi = m.querySelector('#lgq'); qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; draw(); const n = document.querySelector('#lgq'); n.focus(); n.setSelectionRange(pos, pos); };
      m.querySelectorAll('[data-sh]').forEach(el => el.onclick = () => { const sh = JSON.parse(el.dataset.sh); UI.closeModalSilent(); UI.hl = sh.map(k => ({ k, c: 'rgba(255,217,160,.3)', s: '#ffd9a0' })); UI.centerOn(sh[sh.length - 1]); UI.dirty = true; });
    };
    draw();
  };
})();

/* ---------- landscape phone: drop-down drawer with the actions (dock) ---------- */
(function () {
  const mq = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
  const stage = document.querySelector('#stage'); if (!stage) return;
  const btn = document.createElement('button'); btn.id = 'acbtn'; btn.type = 'button'; btn.innerHTML = '<span>▲ Acciones</span><span class="n" hidden></span>'; (document.querySelector('#game') || stage).appendChild(btn);
  const dock = () => document.querySelector('#dock');
  UI.drawer = function (open) { const d = dock(); if (!d) return; d.classList.toggle('open', !!open && mq.matches); btn.classList.toggle('open', !!open && mq.matches); btn.firstChild.textContent = (open && mq.matches) ? '▼ Cerrar' : '▲ Acciones'; };
  btn.onclick = () => UI.drawer(!dock().classList.contains('open'));
  const sync = () => { if (!mq.matches) { const d = dock(); if (d) d.classList.remove('open'); btn.classList.remove('open'); } else UI.drawer(false); if (UI.resize) setTimeout(() => { UI.resize(); UI.dirty = true; }, 60); };
  (mq.addEventListener ? mq.addEventListener('change', sync) : mq.addListener(sync)); window.addEventListener('orientationchange', () => setTimeout(sync, 120));
  // keep the drawer closed after an action; open it by itself when a decision needs the dock (tile placement)
  const after0 = UI.after; UI.after = function () { const r = after0.apply(this, arguments); if (mq.matches) UI.drawer(false); return r; };
  const rd0 = UI.renderDock; UI.renderDock = function () { const r = rd0.apply(this, arguments); const S = UI.S;
    if (mq.matches && S) { const pd = S.pend; if (pd && pd.t === 'place' && pd.who === (UI.cfg.mode === 'net' ? UI.cfg.seat : pd.who) && !S.players[pd.who].ai) UI.drawer(true);
      const nb = btn.querySelector('.n'); const mine = !S.over && S.turn === UI.me() && !S.players[S.turn].ai; const nAct = mine ? document.querySelectorAll('#dock button').length : 0; nb.textContent = nAct; nb.hidden = !nAct; }
    return r; };
  sync();
})();

/* ---------- offline play: service worker precaches the whole game; also a single-file download ---------- */
(function () {
  const O = UI.off = { state: 'checking', n: 0, total: 0 };
  UI.offUpdate = function () {
    const el = document.querySelector('#offst'); if (!el) return;
    const dl = (!window.__OFFLINE_FILE && /^https?:/.test(location.protocol)) ? ' <a href="offline/CaveEvil-offline.html" download="CaveEvil-offline.html" class="offlnk">Descargar versión de un solo archivo</a> (se abre sin internet en cualquier navegador; las partidas se guardan en ese archivo).' : '';
    const net = navigator.onLine ? '' : ' <b>Estás sin conexión ahora mismo: puedes jugar con normalidad.</b>';
    let t;
    if (window.__OFFLINE_FILE) t = '✓ Esta es la versión sin conexión: todo el juego va dentro de este archivo.';
    else if (O.state === 'ready') t = '✓ Lista para jugar sin conexión: el juego completo está guardado en este dispositivo.';
    else if (O.state === 'progress') t = 'Preparando el juego para usarlo sin conexión… ' + Math.round(100 * O.n / Math.max(1, O.total)) + '%';
    else if (O.state === 'unsupported') t = 'Este navegador o esta página no permite guardar el juego para usarlo sin conexión automáticamente.';
    else t = 'Comprobando…';
    el.innerHTML = esc0(t) + net + dl;
  };
  const esc0 = t => String(t);
  const set = (st, n, total) => { O.state = st; if (n != null) { O.n = n; O.total = total; } UI.offUpdate(); };
  window.addEventListener('online', () => UI.offUpdate()); window.addEventListener('offline', () => { UI.offUpdate(); if (UI.toast) UI.toast('Sin conexión: puedes seguir jugando'); });
  if (window.__OFFLINE_FILE || !('serviceWorker' in navigator) || !/^https?:/.test(location.protocol)) { set(window.__OFFLINE_FILE ? 'ready' : 'unsupported'); return; }
  navigator.serviceWorker.addEventListener('message', e => { const d = e.data || {}; if (d.t === 'progress') set('progress', d.n, d.total); else if (d.t === 'ready') set('ready', d.n, d.total); });
  navigator.serviceWorker.register('sw.js').then(reg => navigator.serviceWorker.ready.then(r => { const w = r.active || reg.active; if (w) w.postMessage({ t: 'status' }); })).catch(() => set('unsupported'));
  setTimeout(() => { if (O.state === 'checking') set('unsupported'); }, 12000);
})();

/* ---------- playable tutorial: coach bubbles tied to what the player actually does in a first turn ---------- */
(function () {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  UI.firstRunBox = function () { let seen = '1'; try { seen = localStorage.getItem('ce_tut_seen'); } catch (e) { } if (seen) return '';
    return '<div class="box savebox firstrun"><h3>¿Primera vez en Cave Evil?</h3><p class="muted" style="margin:0 0 10px">Juega un primer turno guiado paso a paso (3-5 minutos): aprenderás a elegir recursos, robar, invocar, mover y terminar el turno.</p><div class="row"><button class="btn pri" id="tutg2">Empezar el tutorial jugable</button></div></div>'; };
  const bindFirst = () => { const b = document.querySelector('#tutg2'); if (b) b.onclick = () => document.querySelector('#tutg').click(); };
  const menu0 = UI.menu; UI.menu = function () { const r = menu0.apply(this, arguments); bindFirst(); return r; };
  const $ = q => document.querySelector(q);
  UI.coachRec = function (S, who) {   // best split of the 3 starting points: affords the most creatures of the starting hand
    let best = [1, 1, 1], bs = -1; const hand = S.players[who].hand.map(u => CE.def(S, u)).filter(d => d.kind === 'creature' || d.kind === 'necro');
    for (let m = 0; m <= 3; m++) for (let g = 0; g + m <= 3; g++) { const r = [m, g, 3 - m - g]; const ok = hand.filter(d => d.cost && d.cost.every((c, i) => c <= r[i])).length; const bal = -Math.abs(m - 1) - Math.abs(g - 1); const sc = ok * 10 + bal; if (sc > bs) { bs = sc; best = r; } }
    return best; };
  const STEPS = [
    { t: '<b>¡Bienvenido a Cave Evil!</b> Vas a jugar tu <b>primer turno</b> con mi ayuda. Yo te explico cada paso y tú haces las acciones de verdad. Si algo ya lo sabes, pulsa «Saltar».', man: 1 },
    { t: 'Este es el <b>mapa</b>. Tu <b>Guarida</b> es la zona de tu color y la ficha <b>N</b> es tu <b>nigromante</b>: si muere o destruyen tu <b>Cristal Ctónico</b> (en tu guarida), pierdes. El rival está en el lado opuesto. Arrastra para mover el mapa; pellizca o usa la rueda para el zoom.', man: 1, map: 1 },
    { t: 'Primero repartes <b>3 puntos de recursos</b> entre <b>Metales, Gore y Llama de Sombra</b>. Sirven para pagar las cartas de tu mano. Te he dejado marcado un reparto que te permite invocar cuanto antes. Pulsa <b>Confirmar</b>.', until: (S, C) => C.done.startRes, hl: '#sr' },
    { t: 'Empieza tu turno. Fase de <b>Conjuración</b> (obligatoria): <b>roba una carta</b> pulsando «Robar» en el mazo que prefieras. Soborno y Construcción suelen ser criaturas y objetos; Invocación y Abismo, criaturas más fuertes.', until: (S, C) => C.done.draw || (S.ph !== 'conj' && !S.pend), hl: '[data-draw]' },
    { t: 'Ahora decide: <b>conserva</b> la carta en tu mano o <b>descártala por recursos</b> (solo uno de los tres tipos de su coste). Conservar suele ser lo mejor al principio.', until: (S, C) => C.done.keep || C.done.disc || (S.pend && S.pend.t !== 'keep' && S.ph !== 'conj'), hl: '#modal .btn' },
    { t: 'Fase de <b>acciones</b>. Cada escuadra puede hacer <b>una acción por turno</b>. Abajo ves tus escuadras (<b>N</b> = tu nigromante) y tu <b>mano</b>. Las cartas en verde se pueden invocar ahora; los iconos de recursos son los que lleva la escuadra del nigromante.', man: 1 },
    { t: 'Toca tu escuadra <b>N</b> en el panel inferior para seleccionarla. Las casillas verdes del mapa son a donde puede moverse.', until: (S, C) => !!UI.selGroup(), hl: '.sqc[data-g]' },
    { t: 'Para <b>invocar</b>, toca una carta verde de tu mano y elige dónde aparece (en la escuadra del nigromante o en una nueva). Paga con tus recursos. <i>Cada criatura invocada acerca el Ojo de Sangre al despertar del Mal.</i> Si no puedes pagar ninguna, pulsa «Saltar».', until: (S, C) => C.done.invoke, hl: '.hc.ok' },
    { t: '<b>Mover</b> es gratis: selecciona una escuadra y toca una casilla verde. Mueve tu nigromante o la criatura recién invocada hacia el centro. Ojo: no te acerques al rival todavía.', until: (S, C) => C.done.move || C.done.step, hl: '.sqc[data-g]' },
    { t: 'Las criaturas con <b>pala</b> pueden <b>excavar</b> (⛏ aparece en el panel al seleccionar su escuadra): crean túneles nuevos. También puedes <b>combatir</b>, <b>contratar</b> o <b>someter</b> a monstruos errantes. Lo verás cuando llegue el momento.', man: 1 },
    { t: 'Ayudas que tienes siempre: <b>❓</b> arriba muestra las reglas de la acción que vas a hacer <i>antes</i> de ejecutarla; <b>📜</b> lista lo que hizo el rival; <b>☷</b> es el historial; <b>👁</b> sombrea las jugadas rivales. <b>Doble toque</b> en una casilla muestra todo lo que hay; en una carta, la amplía.', man: 1 },
    { t: 'Cuando hayas hecho lo que quieras, pulsa <b>Fin de turno</b>.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Ahora juega la <b>IA</b>. Verás sus movimientos iluminados y numerados en el mapa. Cuando vuelva tu turno, repite: robar → acciones → fin de turno.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Tutorial completado!</b> Ya sabes lo esencial. Sigue jugando esta partida o vuelve al menú. Puedes consultar el <b>Reglamento</b> completo en el menú ☰ y la ayuda ❓ en cualquier momento. Para ganar: destruye el Cristal rival, mata a su nigromante o conquista al Mal Despertado.', man: 1, last: 1 },
  ];
  const adjFoe = (S, C) => { const g = S.groups[C.sq1]; const e = Object.values(S.groups).find(o => o.scn === 'E'); return !!(g && e && CE.isAdj(g.pos, e.pos)); };
  const STEPS2 = [
    { t: '<b>Escenario guiado: «La primera escaramuza».</b> Estás a mitad de partida con <b>dos escuadras de criaturas</b> junto a tu nigromante. Aquí practicarás lo más difícil del juego: <b>someter</b> a un monstruo errante, <b>acercarte y atacar</b> a una escuadra enemiga y <b>elegir atributos</b> en el combate. Si algo ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Mira el mapa: tus escuadras <b>I</b> y <b>II</b> están junto a tu nigromante (<b>N</b>). Al sur, pegado a la escuadra II, hay un <b>monstruo errante</b> (ficha gris). Al este, por el túnel, te espera una <b>escuadra de la IA</b>. Cada escuadra puede hacer <b>una acción por turno</b> (atacar, someter, contratar, excavar…); moverse es aparte y gratis.', man: 1, map: 1 },
    { t: '<b>Cómo se pelea.</b> El combate se decide a <b>2 de 3 rondas</b>. En cada ronda se compara un <b>atributo</b>: cada bando suma el atributo de sus criaturas más un <b>D12</b> y gana el total mayor. <b>El atacante elige el atributo de la 1.ª ronda; el defensor elige la 2.ª entre los dos atributos vecinos al primero; la 3.ª, si hace falta, usa el que queda.</b> El bando que pierde 2 rondas <b>muere entero</b>.', man: 1 },
    { t: 'Empieza por el monstruo errante. Pulsa tu escuadra <b>II</b> en el panel inferior para seleccionarla.', until: (S, C) => !!UI.selGroup() && UI.selGroup().slot === 'II' || C.attackW, hl: '.sqc[data-g]' },
    { t: 'Toca la ficha gris del <b>monstruo errante</b> en el mapa (o dos veces para ver todas sus cartas). Verás el % de victoria estimado (también tienes esos botones en el panel inferior de tu escuadra). Elige <b>«Someter»</b>: si ganas, el monstruo <b>se une a ti</b> en una escuadra nueva en vez de morir. Con «Atacar» solo lo matarías y dejaría recursos.', until: (S, C) => C.attackW, hl: '#modal [data-a]', onShow: (S) => { const w = Object.values(S.groups).find(o => o.scn === 'W'); if (w) { UI.centerOn(w.pos); UI.flashAt(w.pos, '#ffd9a0'); } } },
    { t: '¡Combate! <b>Tú eres el atacante</b>: elige el atributo de la 1.ª ronda. Mira bajo cada atributo la cifra de tu bando y la del rival y <b>elige donde más ventaja tengas</b>. En la 2.ª ronda decide el rival entre los dos atributos vecinos, así que <b>conviene que ambos vecinos también te favorezcan</b>.', until: (S, C) => !S.pend && !S.cmb && C.attackW, hl: '#modal .ring button' },
    { t: 'Resultado del combate. Si has sometido al monstruo, mira el panel inferior: tiene su propia <b>escuadra nueva</b> (marcador libre). Recuerda que solo hay <b>cinco marcadores</b> de escuadra en total, incluido el del nigromante.', man: 1 },
    { t: 'Ahora el enemigo. Selecciona tu escuadra <b>I</b> (Gore Warrior + Ugly Ogre) en el panel inferior y <b>muévela</b> a la casilla verde más cercana al rival: al llegar junto a una escuadra enemiga <b>debes detenerte</b> y ya no puedes moverte más este turno.', until: (S, C) => { const g = Object.values(S.groups).find(o => o.owner === C.me && o.slot === 'I'); if (g) C.sq1 = g.id; return adjFoe(S, C); }, hl: '.sqc[data-g]' },
    { t: 'Estás pegado a la escuadra enemiga. Tras moverte puedes <b>atacar en la misma acción</b>. Toca su ficha en el mapa (o usa el botón del panel inferior) y elige <b>«Atacar»</b>; el porcentaje te dice tus probabilidades. Si ves el botón «Atacar con flanqueo», significa que varias de tus escuadras pueden atacar a la vez al mismo objetivo.', until: (S, C) => C.atk2, hl: '#modal [data-a]', onShow: (S, C) => { const e = Object.values(S.groups).find(o => o.scn === 'E'); if (e) { UI.centerOn(e.pos); UI.flashAt(e.pos, '#ff9a8a'); } } },
    { t: 'Otra vez a elegir atributo como atacante. Si pierdes, <b>toda la escuadra muere</b>; si ganas, muere la enemiga y suelta sus <b>recursos</b> en el suelo. Para recogerlos, mueve una escuadra a esa casilla.', until: (S, C) => !S.pend && !S.cmb && C.atk2, hl: '#modal .ring button' },
    { t: 'Fíjate en el <b>historial ☷</b> y en el panel del combate: ahí queda el detalle de cada ronda (dados, atributos y ajustes). Si quieres revisar las reglas exactas de lo que acabas de hacer, el botón <b>❓</b> las muestra <i>antes</i> de cada acción.', man: 1 },
    { t: 'Para terminar el turno, pulsa <b>Fin de turno</b>. Recuerda: <b>los enemigos adjacentes al inicio de tu turno te obligan a combatir</b> antes de hacer nada más (Fase 1), así que no dejes escuadras débiles pegadas a las del rival.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Verás sus movimientos iluminados y numerados. Cuando vuelva tu turno, ya tienes las bases del combate.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Ya sabes someter monstruos, acercarte y atacar, y elegir atributos. Sigue jugando esta partida o vuelve al menú: tienes más ayuda en <b>Reglamento</b> (☰) y el botón <b>❓</b>. Prueba ahora una partida normal con el <b>tutorial del primer turno</b> si aún no lo has hecho.', man: 1, last: 1 },
  ];
  const adjSlot = (slot) => (S, C) => { const g = Object.values(S.groups).find(o => o.owner === C.me && o.slot === slot); const e = Object.values(S.groups).find(o => o.scn === 'E'); return !!(g && e && CE.isAdj(g.pos, e.pos)); };
  const STEPS3 = [
    { t: '<b>Escenario guiado: «Cerco en la guarida».</b> Una <b>escuadra enemiga</b> ha entrado en tu guarida. Tus dos escuadras, por separado, tienen <b>pocas opciones</b> contra ella… pero juntas es otra historia. Aprenderás el <b>combate con flanqueo</b>. Si ya lo dominas, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Tus escuadras <b>I</b> (Gore Warrior) y <b>II</b> (Hunched One) están junto a tu nigromante. El intruso (con el color de la IA) está a dos casillas, en la salida de tu guarida. Cada escuadra puede hacer <b>una acción</b> por turno; moverse es gratis y aparte.', man: 1, map: 1, onShow: (S) => { const e = Object.values(S.groups).find(o => o.scn === 'E'); if (e) UI.flashAt(e.pos, '#ff9a8a'); } },
    { t: '<b>Flanqueo.</b> Si mueves una escuadra junto a un enemigo, antes de combatir puedes <b>mover otras escuadras tuyas junto al mismo enemigo</b>. Todas pelean <b>juntas</b>: suman sus atributos y comparten el resultado. <b>Si pierden, mueren todas</b>; si ganan, ganan todas. Ojo: si el enemigo tiene <i>otra</i> escuadra pegada a una de las tuyas, esa vez <b>no se le puede flanquear</b>.', man: 1 },
    { t: 'Selecciona tu escuadra <b>I</b> en el panel inferior y <b>muévela</b> a una casilla verde pegada al intruso. Al llegar junto a un enemigo <b>debe detenerse</b>.', until: (S, C) => adjSlot('I')(S, C), hl: '.sqc[data-g]' },
    { t: 'Todavía <b>no ataques</b>. Selecciona ahora la escuadra <b>II</b> y muévela también <b>junto al mismo enemigo</b>. Así preparas el flanqueo.', until: (S, C) => adjSlot('II')(S, C), hl: '.sqc[data-g]' },
    { t: 'Toca la ficha del intruso en el mapa (o usa el panel inferior). Compara: <b>«Atacar»</b> con una sola escuadra tiene un porcentaje bajo, mientras que <b>«Atacar con flanqueo»</b> con las dos juntas sube mucho. Elige el <b>flanqueo</b>.', until: (S, C) => C.done.attack, hl: '#modal [data-a]', onShow: (S) => { const e = Object.values(S.groups).find(o => o.scn === 'E'); if (e) { UI.centerOn(e.pos); UI.flashAt(e.pos, '#ff9a8a'); } } },
    { t: 'Combate. Sigues siendo el atacante: elige el atributo de la 1.ª ronda mirando las cifras de <b>tu bando completo</b> (las dos escuadras suman) frente a las del rival. Recuerda: el rival elige la 2.ª entre los dos atributos vecinos.', until: (S, C) => !S.pend && !S.cmb && C.done.attack, hl: '#modal .ring button' },
    { t: 'Resultado. Si has ganado, las criaturas enemigas muertas son <b>puntos de muerte</b> para ti y sueltan <b>recursos</b> en el suelo. Con flanqueo, <b>ambas escuadras han gastado su acción</b> este turno. Si hubieras perdido, habrían muerto las dos: por eso conviene mirar el % antes de decidir.', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir la partida con normalidad.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Ya sabes <b>flanquear</b>: mover varias escuadras junto al mismo enemigo y atacar juntas. Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  const eyeOf = (S) => (S.eyes || [])[0];
  const STEPS4 = [
    { t: '<b>Escenario guiado: «El Ojo y la bomba».</b> Aprenderás a usar el <b>Floating Eye</b> (un objeto móvil que te deja <b>ver la mano del rival</b>) y qué pasa con las <b>bombas</b>. Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Tu escuadra <b>I</b> lleva un <b>Floating Eye</b> y la <b>II</b> una <b>Shrapnel Bomb</b>. Al final del túnel, al este, está el <b>nigromante rival</b>. El Ojo se mueve hasta <b>3 pasos</b>, atraviesa escuadras, ocupa un marcador de escuadra y <b>solo lo destruye una bomba</b>. Si termina junto al nigromante rival, ves su mano.', man: 1, map: 1, onShow: (S) => { const e = CE.playerGroups(S, 1).find(g => g.slot === 'N'); if (e) UI.flashAt(e.pos, '#ff9a8a'); } },
    { t: 'Selecciona tu escuadra <b>I</b>, toca su carta <b>Floating Eye</b> y pulsa <b>«Usar»</b>. Después toca la casilla marcada que quede <b>junto al nigromante rival</b> (la más al este).', until: (S, C) => !!eyeOf(S), hl: '.sqc[data-g]' },
    { t: '¡Lo has soltado! Si has quedado pegado al nigromante rival, se muestra su <b>mano</b>: así sabes qué criaturas puede invocar y cuánto te amenaza. El Ojo solo se mueve o se recoge <b>una vez por turno</b>; en turnos siguientes tócalo para moverlo o devolverlo a una escuadra con sitio.', man: 1, onShow: (S) => { const e = eyeOf(S); if (e) { UI.centerOn(e.pos); UI.flashAt(e.pos, '#ffd9a0'); } } },
    { t: '<b>Bombas.</b> Tu escuadra <b>II</b> lleva una <b>Shrapnel Bomb</b>: mata a las criaturas <b>pequeñas</b> en un radio al azar (1-4 casillas) alrededor de la escuadra que la detona. Al este hay dos pequeños asaltantes enemigos. Pero cuidado: <b>afecta también a los tuyos</b> (tu Gore Warrior es pequeño) y a <b>cualquier Floating Eye</b> en el radio, ¡incluido el tuyo! Selecciona la escuadra <b>II</b>, toca su Shrapnel Bomb y pulsa «Usar».', until: (S, C) => !!C.done.use, hl: '.sqc[data-g]' },
    { t: 'Revisa el <b>historial ☷</b>: dice cuántas criaturas ha destruido y si tu Ojo ha sobrevivido. Una bomba es lo <b>único</b> que mata un Floating Eye. Recuerda además que <b>el defensor puede detonar una bomba</b> al ser atacado, antes del combate: la IA lo hará si le compensa, y a ti te saldrá un aviso.', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir con normalidad.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Ya sabes espiar con el Floating Eye y usar bombas. Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  const STEPS5 = [
    { t: '<b>Escenario guiado: «Un Hellion contra todos».</b> Aprenderás los <b>combates encadenados</b>. Un <b>High Hellion</b> ataca por separado a <b>todas las escuadras enemigas pegadas</b> a su escuadra, una pelea tras otra. Si pierde alguna, sigue luchando las demás y <b>muere al final</b>. (El <b>Attacktite</b> funciona parecido: pelea por separado contra cada criatura de la escuadra defensora.) Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Tu escuadra <b>I</b> (<b>High Hellion</b> + Gore Warrior) está pegada a <b>dos escuadras enemigas</b>: un Haunter con un Bat Web y un Stabbist. Cada pelea es independiente: en cada una <b>solo mueren las criaturas que luchan</b>, no toda la escuadra.', man: 1, onShow: (S) => Object.values(S.groups).filter(o => o.scn === 'E').forEach(e => UI.flashAt(e.pos, '#ff9a8a')) },
    { t: 'Selecciona la escuadra <b>I</b>, toca una de las escuadras enemigas y elige <b>«Atacar»</b>. El juego añade solo las demás escuadras adyacentes a la cadena.', until: (S, C) => !!C.done.attack, hl: '#modal [data-a]', onShow: (S) => { const e = Object.values(S.groups).find(o => o.scn === 'E'); if (e) { UI.centerOn(e.pos); } } },
    { t: 'Primera pelea de la cadena. Eres el atacante: elige el atributo de la 1.ª ronda con ventaja. Tras el resultado, empezará <b>otra pelea contra la siguiente escuadra</b>, y volverás a elegir atributo.', until: (S, C) => !S.pend && !S.cmb && !S.chain && C.done.attack, hl: '#modal .ring button' },
    { t: 'Fin de la cadena. Mira el historial ☷: cada pelea tiene su detalle. Si el High Hellion ha perdido alguna, ha seguido atacando y ha muerto al final; si las ganó todas, sobrevive.', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir con normalidad.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Ya conoces los combates encadenados. Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  const STEPS6 = [
    { t: '<b>Escenario guiado: «Asalto al Cristal».</b> Vas a ver <b>cómo se gana</b>. Hay varias vías: <b>destruir el Cristal Ctónico</b> rival (su nigromante muere con él), <b>matar al nigromante</b> rival, derrotar a un Mal Despertado (Emperador, Cabrón, Diosa…) o devolver los Ojos al Cristal. Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Tu escuadra <b>I</b> (High Hellion, Stabbist y Ugly Ogre) ya está <b>pegada al Cristal rival</b> (💎 en el mapa). Una escuadra adyacente —o con ataque a distancia y línea de visión— puede atacar el Cristal como su acción del turno. El Cristal cuenta como <b>defensor con 12 en todos los atributos</b>, y le ayudan sus escuadras pegadas.', man: 1, onShow: (S) => { const k = S.lair[1].crystal; UI.centerOn(k); UI.flashAt(k, '#ff9a8a'); } },
    { t: 'Selecciona la escuadra <b>I</b> en el panel inferior y pulsa <b>«💎 Atacar Cristal»</b>.', until: (S, C) => !!C.done.crystal, hl: '.sqc[data-g]' },
    { t: 'Combate contra el Cristal. Eliges el atributo de la 1.ª ronda como atacante, igual que en cualquier pelea (2 de 3 rondas). Si ganas, el Cristal cae, su nigromante muere y <b>la partida termina con tu victoria</b>.', until: (S, C) => !!S.over, hl: '#modal .ring button' },
  ];
  const STEPS7 = [
    { t: '<b>Escenario guiado: «El Caballero Lich».</b> El <b>Lich Knight</b> <b>refleja</b> cualquier conjuro o ítem enemigo contra quien lo lanza. Aprenderás a lanzar un conjuro con inteligencia cerca de uno. Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Tu escuadra <b>I</b> lleva un <b>Mind Control</b> (toma el control de una escuadra rival cercana durante varios turnos). El rival tiene <b>dos escuadras</b>: una con el <b>Lich Knight</b> y un Ratman, y otra con un <b>Ugly Ogre</b>, sin protección. Si apuntas el conjuro contra la escuadra del Lich, <b>se refleja contra ti</b>.', man: 1, onShow: (S) => { const l = Object.values(S.groups).find(o => o.scn === 'L'); if (l) { UI.centerOn(l.pos); UI.flashAt(l.pos, '#d0a0ff'); } } },
    { t: 'Selecciona la escuadra <b>I</b>, toca la carta <b>Mind Control</b> y pulsa <b>«Lanzar»</b>. Como hay un Lich a tu alcance, el juego te pregunta: elige <b>«Objetivo automático»</b>, que evita al Lich y apunta a la escuadra del <b>Ugly Ogre</b>. La otra opción, «Apuntar al Lich Knight», provoca el reflejo contra ti a propósito y normalmente no conviene.', until: (S, C) => !!C.done.cast, hl: '.sqc[data-g]' },
    { t: 'Revisa el historial ☷: has tomado el control del Ugly Ogre durante unos turnos y puedes usarlo. Cuando acabe el conjuro vuelve al rival. Lo mismo ocurre con <b>Override Lord, Peon Mind Control y Chain Lightning</b>: si el conjuro o el rayo toca a un Lich, <b>rebota</b>.', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir con normalidad.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Ya sabes cómo actúa el Lich Knight. Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  const STEPS8 = [
    { t: '<b>Escenario guiado: «Attacktite».</b> El <b>Attacktite</b> puede pelear <b>por separado contra cada criatura</b> de la escuadra defensora, en vez de contra todas juntas. Si el juego calcula que así tienes más probabilidades, lo hace solo. Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Tu escuadra <b>I</b> es un solo <b>Attacktite</b>. Al este hay una escuadra rival con <b>dos criaturas</b> (Gore Warrior y Bat Web). Contra las dos juntas tendrías pocas opciones, pero <b>una a una</b> son mucho mejores. Selecciona la escuadra <b>I</b>, toca la escuadra enemiga y elige <b>«Atacar»</b>.', until: (S, C) => !!C.done.attack, hl: '#modal [data-a]', onShow: (S) => { const e = Object.values(S.groups).find(o => o.scn === 'E'); if (e) { UI.centerOn(e.pos); UI.flashAt(e.pos, '#ff9a8a'); } } },
    { t: 'Se encadenan <b>dos peleas</b>, una contra cada criatura. Eliges atributo como atacante en cada una. <b>Solo muere la criatura que lucha</b> si pierde; el Attacktite sigue vivo mientras gane.', until: (S, C) => !S.pend && !S.cmb && !S.chain && C.done.attack, hl: '#modal .ring button' },
    { t: 'Revisa el historial ☷: verás «Attacktite combate por separado contra cada criatura» y el detalle de cada pelea.', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir con normalidad.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  const STEPS9 = [
    { t: '<b>Escenario guiado: «Chain Lightning».</b> El rayo ataca <b>6 casillas enlazadas</b>: la primera adyacente a tu escuadra y cada una pegada a la anterior. Eliges tú el camino y destruye a las criaturas pequeñas, medianas… de cualquier bando que esté en él, <b>también las tuyas</b>. Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Hay <b>tres escuadras enemigas en fila</b> a lo largo del túnel, hacia el este. Tu escuadra <b>I</b> lleva el conjuro <b>Chain Lightning</b>. El mejor camino sigue el túnel y pasa por las tres, evitando tus propias escuadras.', man: 1, onShow: (S) => Object.values(S.groups).filter(o => o.scn === 'E').forEach(e => UI.flashAt(e.pos, '#ff9a8a')) },
    { t: 'Selecciona la escuadra <b>I</b>, toca la carta <b>Chain Lightning</b> y pulsa «Lanzar». Elige <b>«Trazar yo el camino»</b> y toca las 6 casillas del túnel en orden, empezando por la adyacente a tu escuadra. Si prefieres, «Automático» elige el mejor camino.', until: (S, C) => !!C.done.cast, hl: '.sqc[data-g]' },
    { t: 'Mira el historial ☷: cuántas criaturas ha destruido el rayo. Si el camino hubiese pasado por un <b>Lich Knight</b>, el rayo habría rebotado contra ti.', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir con normalidad.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  const STEPS10 = [
    { t: '<b>Escenario guiado: «Contratar y excavar».</b> Aprenderás la <b>economía</b> sobre el mapa: los recursos que lleva una escuadra, <b>contratar</b> a un monstruo errante pagando en vez de pelear, y <b>excavar</b> túneles nuevos. Si ya lo sabes, pulsa «Saltar».', man: 1, map: 1 },
    { t: 'Las escuadras llevan sus <b>recursos</b> (⛏ Metales, 🩸 Gore, 🔥 Llama) en el panel inferior. Tu escuadra <b>I</b> lleva 4 de cada. Junto a ella hay un <b>monstruo errante</b> (Ratmen). En vez de someterlo en combate puedes <b>contratarlo</b>: pagas su coste con los recursos de tu escuadra y se une a ti sin pelea.', man: 1, onShow: (S) => { const w = Object.values(S.groups).find(o => o.scn === 'W'); if (w) { UI.centerOn(w.pos); UI.flashAt(w.pos, '#ffd9a0'); } } },
    { t: 'Selecciona la escuadra <b>I</b>, toca al monstruo errante y elige <b>«Contratar»</b>. El coste se descuenta de los recursos que lleva la escuadra.', until: (S, C) => !!C.done.hire, hl: '#modal [data-a]' },
    { t: '¡Contratado! El monstruo forma ya una escuadra nueva (marcador libre) y ha costado recursos de la escuadra que pagó: mira el panel inferior. Recuerda que solo hay <b>cinco marcadores</b> de escuadra.', man: 1 },
    { t: '<b>Excavar.</b> Tu escuadra <b>II</b> es un <b>Caveling</b>, una criatura con velocidad de excavación. Selecciónala y pulsa <b>«⛏ Excavar»</b> en el panel inferior: se roba una carta de excavación y se colocan <b>3 rocas</b>. Cada turno que sigas excavando se retira una; cuando quedan 0 colocas la loseta y se abre un túnel nuevo (el mapa es roca hasta que se excava).', until: (S, C) => !!C.done.dig, hl: '.sqc[data-g]', onShow: (S) => { const g = Object.values(S.groups).find(o => o.owner === 0 && o.slot === 'II'); if (g) { UI.centerOn(g.pos); UI.flashAt(g.pos, '#ffd9a0'); } } },
    { t: 'Ya has empezado la excavación. Mientras dura, esa escuadra <b>no se mueve ni hace otra acción</b>; en tus siguientes turnos pulsa <b>«Seguir excavando»</b> hasta terminar. Si prefieres parar, «Abandonar excavación».', man: 1 },
    { t: 'Pulsa <b>Fin de turno</b> cuando quieras.', until: (S, C) => C.t11 != null && S.turnNo > C.t11, hl: '#end' },
    { t: 'Juega la <b>IA</b>. Cuando vuelva tu turno puedes seguir excavando.', until: (S, C) => S.over || (S.turn === C.me && C.t11 != null && S.turnNo >= C.t11 + 2) },
    { t: '<b>¡Escenario completado!</b> Ya sabes contratar y empezar a excavar. Sigue jugando esta partida o vuelve al menú.', man: 1, last: 1 },
  ];
  UI.coachBegin = function (kind) {
    UI.coach = { i: 0, done: {}, me: UI.S.players.findIndex(p => !p.ai), endNo: 0, kind: kind || 'basic', steps: kind === 'skirmish' ? STEPS2 : kind === 'flank' ? STEPS3 : kind === 'eye' ? STEPS4 : kind === 'chain' ? STEPS5 : kind === 'crystal' ? STEPS6 : kind === 'lich' ? STEPS7 : kind === 'attacktite' ? STEPS8 : kind === 'lightning' ? STEPS9 : kind === 'economy' ? STEPS10 : STEPS }; UI.coachRender();
    if (!UI.coachT) UI.coachT = setInterval(() => { if (UI.coach) UI.coachRender(true); }, 450);
  };
  UI.coachEnd = function () { UI.coach = null; const b = $('#coach'); if (b) b.remove(); document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl')); };
  UI.coachRender = function (tick) {
    const C = UI.coach, S = UI.S; if (!C || !S) return;
    // advance through steps already satisfied
    let guard = 0; const ST = C.steps || STEPS; const basic = !C.kind || C.kind === 'basic'; const endI = ST.findIndex(x => x.hl === '#end');
    while (C.i < ST.length - 1 && ST[C.i].until && ST[C.i].until(S, C) && guard++ < 20) { if (ST[C.i].id === 'end') C.endNo = S.turnNo; C.i++; C.shown = null; }
    if (C.i === endI && C.t11 == null) C.t11 = S.turnNo;
    if (basic && C.i === 2 && C.prevI !== 2 && S.pend && S.pend.t === 'startRes' && !UI.modalOpen) { C.prevI = 2; setTimeout(() => UI.tick(), 30); }
    const st = ST[C.i]; if (!st) return;
    let b = $('#coach'); if (!b) { b = document.createElement('div'); b.id = 'coach'; document.body.appendChild(b); }
    if (C.shown !== C.i) { C.shown = C.i; let txt = st.t;
      if (basic && C.i === 2) { const r = UI.coachRec(S, C.me); txt += '<br><small>Reparto sugerido: ⛏ Metales ' + r[0] + ' · 🩸 Gore ' + r[1] + ' · 🔥 Llama ' + r[2] + '.</small>'; }
      b.innerHTML = '<div class="cbar"><span class="cstep">' + (basic ? 'Tutorial' : C.kind === 'flank' ? 'Cerco' : C.kind === 'eye' ? 'Ojo y bomba' : C.kind === 'chain' ? 'Hellion' : C.kind === 'crystal' ? 'Cristal' : C.kind === 'lich' ? 'Lich' : C.kind === 'attacktite' ? 'Attacktite' : C.kind === 'lightning' ? 'Rayo' : C.kind === 'economy' ? 'Economía' : 'Escaramuza') + ' · ' + (C.i + 1) + '/' + ST.length + '</span><button class="cx" title="Salir del tutorial" aria-label="Salir del tutorial">✕</button></div><div class="ctxt">' + txt + '</div><div class="crow">' + (st.last ? '' : '<button class="btn sm ghost" id="cskip">Saltar</button>') + (st.man ? '<button class="btn sm pri" id="cnext">' + (st.last ? 'Seguir jugando' : 'Siguiente') + '</button>' : '') + '</div>';
      b.querySelector('.cx').onclick = () => UI.coachEnd();
      const sk = b.querySelector('#cskip'); if (sk) sk.onclick = () => { C.i++; C.shown = null; UI.coachRender(); if (basic && C.i === 2) UI.tick(); };
      const nx = b.querySelector('#cnext'); if (nx) nx.onclick = () => { if (st.last) return UI.coachEnd(); C.i++; C.shown = null; UI.coachRender(); if (basic && C.i === 2) UI.tick(); };
      if (st.onShow) st.onShow(S, C);
      if (st.map) { const N = CE.playerGroups(S, C.me).find(g => g.slot === 'N'); if (N) { UI.centerOn(N.pos); UI.flashAt(N.pos, '#ffd9a0'); } }
    }
    document.querySelectorAll('.coach-hl').forEach(e => e.classList.remove('coach-hl'));
    if (st.hl) { const e = document.querySelector(st.hl); if (e) e.classList.add('coach-hl'); }
  };
  const a0 = UI.after; UI.after = function (a) { const r = a0.apply(this, arguments); if (UI.coach && a) { UI.coach.done[a.a] = 1; if (a.a === 'attack' && a.atk) { const ag = UI.S.groups[a.atk[0]]; if (ag && ag.slot === 'II') UI.coach.attackW = 1; else UI.coach.atk2 = 1; } if (a.a === 'end') UI.coach.endNo = UI.S.turnNo; UI.coachRender(); } return r; };
  const r0 = UI.refresh; UI.refresh = function () { const r = r0.apply(this, arguments); if (UI.coach) setTimeout(() => UI.coachRender(), 30); return r; };
  const m0 = UI.menu; UI.menu = function () { UI.coachEnd(); return m0.apply(this, arguments); };
})();

UI.tkModal = function (pd) {
  const S = UI.S; const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const m = UI.modal('<h2>Conocimiento taumatúrgico</h2><p>Robas ' + pd.left + ' carta(s) de los descartes. Elige el mazo (se toma la carta de arriba del descarte).</p><div class="row" style="flex-wrap:wrap;gap:8px;justify-content:center">' + pd.decks.map(d => { const u = S.disc[d][S.disc[d].length - 1]; return '<button class="btn" data-d="' + d + '">' + esc(CE.DECKNAME[d]) + ': ' + esc(CE.def(S, u).name) + '</button>'; }).join('') + '</div>');
  m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act0({ a: 'tk', deck: b.dataset.d }); });
};
UI.windModal = function (pd) {
  const S = UI.S; const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const m = UI.modal('<h2>Viento demoníaco</h2><p>Elige la criatura que entregas al jugador de tu derecha.</p><div class="row" style="flex-wrap:wrap;gap:8px;justify-content:center">' + pd.cands.map(u => '<button class="btn" data-u="' + u + '">' + esc(CE.def(S, u).name) + '</button>').join('') + '</div>');
  m.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act0({ a: 'wind', u: +b.dataset.u }); });
};
UI.efocusModal = function (pd) {
  const S = UI.S; const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const m = UI.modal('<h2>El Emperador despierta su ira</h2><p>Tienes más Puntos de Muerte enemigos: <b>tú decides</b> a qué nigromante perseguirá el Emperador (puedes elegirte a ti mismo).</p><div class="row" style="flex-wrap:wrap;gap:8px;justify-content:center">' + pd.opts.map(q => '<button class="btn" data-p="' + q + '">' + esc(S.players[q].name) + (q === pd.who ? ' (tú)' : '') + '</button>').join('') + '</div>');
  m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act0({ a: 'efocus', p: +b.dataset.p }); });
};
UI.dpickModal = function (pd) {
  const S = UI.S; const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const m = UI.modal('<h2>Efecto de muerte: ' + esc(pd.name) + '</h2><p>Elige la criatura de la escuadra vencedora que sufre el efecto (permanente).</p><div class="row" style="flex-wrap:wrap;gap:8px;justify-content:center">' + pd.cands.map(u => '<button class="btn" data-u="' + u + '">' + esc(CE.def(S, u).name) + '</button>').join('') + '</div>');
  m.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act0({ a: 'dpick', u: +b.dataset.u }); });
};
UI.defBombModal = function (pd) {
  const S = UI.S; const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const g = S.groups[pd.tgtId]; if (g) UI.centerOn(g.pos);
  const abs = pd.abs || []; const nm = { psycho: 'Destruir todo a 1 casilla (Psicomante)', tele: 'Teletransportarse hasta 5 casillas (Rotten Magi)', split: 'Dividir al Mago Negro' };
  const btns = pd.bombs.map(u => '<button class="btn pri" data-b="' + u + '">Detonar ' + esc(CE.def(S, u).name) + '</button>').join('') +
    abs.map((x, i) => '<button class="btn pri" data-ab="' + i + '">' + (x.ab === 'ice' ? 'Seducir a la escuadra atacante (Ice Dead Sorceress)' : nm[x.ab]) + ' · 1 vez por partida</button>').join('');
  if (pd.kind === 'thr') { const m2 = UI.modal('<h2>¡Estás amenazado!</h2><p>' + esc(S.players[pd.p].name) + ' lanza un hechizo o derrumbe que te afecta. Puedes responder con el <b>poder de tu nigromante</b> (una vez por partida) o dejar que ocurra.</p><div class="row" style="flex-wrap:wrap">' + abs.map((x, i) => '<button class="btn pri" data-ab="' + i + '">' + (x.ab === 'ice' ? 'Seducir a la escuadra agresora (Ice Dead Sorceress)' : nm[x.ab]) + '</button>').join('') + '<button class="btn" data-b="">No hacer nada</button></div>');
    m2.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act0({ a: 'defbomb', u: null }); });
    m2.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const x = abs[+b.dataset.ab]; UI.closeModalSilent(); if (x.ab === 'tele') { const gN = Object.values(S.groups).find(q => q.owner === pd.who && q.slot === 'N'); UI.eyeStart({ t: 'dtele' }, CE.teleCells(S, pd.who, gN)); UI.hint('Rotten Magi: toca la casilla donde te teletransportas'); } else UI.act0(Object.assign({ a: 'defbomb' }, x)); }); return; }
  const m = UI.modal('<h2>¡Te atacan!</h2><p>' + esc(S.players[pd.p].name) + ' ataca a tu escuadra' + (g && g.slot ? ' ' + esc(g.slot) : '') + '. Estás en combate: antes de la pelea puedes ' + (pd.bombs.length ? '<b>detonar una bomba</b> (también te afecta a ti si estás en el radio)' : '') + (pd.bombs.length && abs.length ? ' o ' : '') + (abs.length ? 'usar el <b>poder de tu nigromante</b> (una vez por partida)' : '') + '.</p><div class="row" style="flex-wrap:wrap">' + btns + '<button class="btn" data-b="">No usar nada, combatir</button></div>');
  m.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act0({ a: 'defbomb', u: b.dataset.b === '' ? null : +b.dataset.b }); });
  m.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { const x = abs[+b.dataset.ab]; UI.closeModalSilent();
    if (x.ab === 'tele') { const gN = Object.values(S.groups).find(q => q.owner === pd.who && q.slot === 'N'); UI.eyeStart({ t: 'dtele' }, CE.teleCells(S, pd.who, gN)); UI.hint('Rotten Magi: toca la casilla donde te teletransportas'); }
    else UI.act0(Object.assign({ a: 'defbomb' }, x)); });
};

/* Floating Eye UI: choose destination hex, or manage a deployed eye */
UI.eyeStart = function (ctx, cells) { UI.ctx = ctx; UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = cells.map(k => ({ k, c: 'rgba(255,217,160,.28)', s: '#ffd9a0' })); UI.hint('Floating Eye: toca la casilla de destino (hasta 3 pasos, atraviesa escuadras)'); UI.refresh(); UI.dirty = true; };
UI.eyeBox = function (e) {
  const $ = q => document.querySelector(q), S = UI.S, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const used = S.cards[e.u].eyeT === S.turnNo; const near = CE.playerGroups(S, e.owner).filter(g => g.pos && CE.dist(g.pos, e.pos) <= 1 && CE.fits(S, g.cards.concat([e.u])));
  const m = UI.modal('<h2>👁 Floating Eye · marcador ' + esc(e.slot) + '</h2><p class="muted" style="font-size:13px">Objeto móvil: movimiento 3, atraviesa escuadras, no se apila, solo lo destruye una bomba. Si queda junto a un nigromante enemigo ves la mano de su jugador.</p>' + (used ? '<p>Ya lo has usado este turno.</p>' : '<div class="row" style="flex-wrap:wrap"><button class="btn pri" id="eym">Mover</button>' + near.map(g => '<button class="btn" data-eg="' + g.id + '">Recoger en escuadra ' + esc(g.slot) + '</button>').join('') + '</div>') + '<div class="row"><button class="btn" id="eyc">Cerrar</button></div>');
  if ($('#eym')) $('#eym').onclick = () => { UI.closeModalSilent(); UI.eyeStart({ t: 'eyeMov', e: e.id }, CE.eyeCells(S, e.pos)); };
  m.querySelectorAll('[data-eg]').forEach(b => b.onclick = () => { UI.closeModalSilent(); UI.act({ a: 'eyeRecover', e: e.id, g: +b.dataset.eg }); });
  if ($('#eyc')) $('#eyc').onclick = () => UI.closeModalSilent();
};
(function () {
  const prev = UI.tap;
  UI.tap = function (k, e) {
    const S = UI.S;
    if (S && S.pend && S.pend.t === 'defbomb' && UI.ctx && UI.ctx.t === 'dtele') { const hit = (UI.hl || []).some(h => h.k === k); UI.ctx = null; UI.hl = null; if (hit) UI.act0({ a: 'defbomb', ab: 'tele', k }); else UI.refresh(); return; }
    if (S && S.pend && S.pend.t === 'wpath' && UI.ctx && UI.ctx.t === 'wPath') { if ((S.pend.cands || []).includes(k)) { UI.ctx = null; UI.hl = null; UI.act0({ a: 'wpath', k }); } return; }
    if (S && S.pend && S.pend.t === 'espot' && UI.ctx && UI.ctx.t === 'eSpot') { if ((S.pend.cands || []).includes(k)) { UI.ctx = null; UI.hl = null; UI.act0({ a: 'espot', k }); } return; }
    if (S && !S.over && !UI.hideTokens && UI.isHumanTurn() && !S.pend && S.ph === 'sq') {
      const c = UI.ctx;
      if (c && c.t === 'gateP') { UI.ctx = null; const hit = (UI.hl || []).some(h => h.k === k); UI.hl = null; if (hit) UI.act({ a: 'gatePlace', g: c.g, u: c.u, to: k }); else UI.refresh(); return; }
      if (!c && UI.sel && S.groups[UI.sel.gid]) { const gt = (S.gates || []).find(x => x.pos === k && x.owner !== S.turn); if (gt && CE.gateTargets(S, S.groups[UI.sel.gid]).includes(gt) && CE.canAct(S, S.groups[UI.sel.gid])) { UI.act({ a: 'gateAtk', g: UI.sel.gid, gt: gt.id }); return; } }
      if (c && c.t === 'magT') { UI.ctx = null; const hit = (UI.hl || []).some(h => h.k === k); UI.hl = null; const tg = hit && CE.groupsAt(S, k).find(o => o.owner >= 0 && o.owner !== S.turn && (UI.forced == null || o.id === UI.forced)); const ds = tg ? CE.magnetDests(S, tg) : []; if (!ds.length) { UI.refresh(); return; } UI.eyeStart({ t: 'magD', g: c.g, u: c.u, tg: tg.id }, ds); UI.hint('Magnetic Rune Stone: toca la casilla de destino (hasta 2 pasos)'); return; }
      if (c && c.t === 'magD') { UI.ctx = null; const hit = (UI.hl || []).some(h => h.k === k); UI.hl = null; if (hit) UI.act({ a: 'magnet', g: c.g, u: c.u, tg: c.tg, to: k }); else UI.refresh(); return; }
      if (c && (c.t === 'eyeDep' || c.t === 'eyeMov')) { UI.ctx = null; const hit = (UI.hl || []).some(h => h.k === k); UI.hl = null; if (hit) UI.act(c.t === 'eyeDep' ? { a: 'eyeDeploy', g: c.g, u: c.u, to: k } : { a: 'eyeMove', e: c.e, to: k }); else UI.refresh(); return; }
      const eye = (S.eyes || []).find(x => x.pos === k && x.owner === S.turn);
      if (eye && !CE.groupsAt(S, k).length) { UI.eyeBox(eye); return; }
    }
    return prev.call(this, k, e);
  };
})();

/* Chain Lightning: the caster draws the 6 linked spaces */
UI.chainStart = function (g, u) { UI.ctx = { t: 'chain', g: g.id, u, path: [] }; UI.sel = null; UI.reach = null; UI.targets = null; UI.chainHl(); };
UI.chainHl = function () {
  const S = UI.S, c = UI.ctx, g = S.groups[c.g]; const last = c.path.length ? c.path[c.path.length - 1] : g.pos;
  const cand = CE.nb(last).filter(k => S.map.h[k] && S.map.h[k].o && !S.map.h[k].carcass && k !== g.pos && !c.path.includes(k));
  UI.hl = c.path.map(k => ({ k, c: 'rgba(255,170,60,.45)', s: '#ffaa3c' })).concat(c.path.length < 6 ? cand.map(k => ({ k, c: 'rgba(127,196,107,.28)', s: '#7fc46b' })) : []);
  UI.hint('Chain Lightning: casilla ' + (c.path.length + 1) + ' de 6 (toca la última casilla naranja para quitarla; toca fuera para cancelar)'); UI.refresh(); UI.dirty = true; };
(function () {
  const prev = UI.tap;
  UI.tap = function (k, e) {
    const S = UI.S, c = UI.ctx;
    if (c && c.t === 'chain' && S && !S.over && UI.isHumanTurn() && !S.pend && S.ph === 'sq') {
      const last = c.path[c.path.length - 1];
      if (k === last) { c.path.pop(); UI.chainHl(); return; }
      if ((UI.hl || []).some(h => h.k === k) && !c.path.includes(k)) { c.path.push(k); if (c.path.length === 6) { const a = { a: 'cast', g: c.g, u: c.u, path: c.path.slice() }; UI.ctx = null; UI.hl = null; UI.act(a); } else UI.chainHl(); return; }
      UI.ctx = null; UI.hl = null; UI.refresh(); return;
    }
    return prev.call(this, k, e);
  };
})();

/* ===== Conexión directa (WebRTC) entre los dos navegadores del modo a distancia =====
   Se intercambian una sola vez dos códigos (oferta y respuesta); después las jugadas viajan en tiempo real por un canal de datos.
   Si no se puede conectar, el intercambio manual de códigos sigue funcionando igual. */
(function () {
  const $ = q => document.querySelector(q); const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bin2 = (buf) => { let s = ''; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const un2 = (str) => { const b = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const enc = async (o) => { const j = JSON.stringify(o);
    if (window.CompressionStream) { try { const cs = new CompressionStream('deflate-raw'); const w = cs.writable.getWriter(); w.write(new TextEncoder().encode(j)); w.close(); return 'CEW.z' + bin2(await new Response(cs.readable).arrayBuffer()); } catch (e) { } }
    return 'CEW.p' + b64e(o); };
  const dec = async (raw) => { raw = String(raw || '').trim(); if (!/^CEW\.[zp]/.test(raw)) throw 0; const body = raw.slice(5);
    if (raw[4] === 'z') { const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(un2(body)); w.close(); return JSON.parse(new TextDecoder().decode(await new Response(ds.readable).arrayBuffer())); }
    return JSON.parse(decodeURIComponent(escape(atob(body.replace(/-/g, '+').replace(/_/g, '/'))))); };
  const ICE = () => UI.rtcIce || [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  const gather = (pc) => new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 5000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
  const L = UI.live = { pc: null, dc: null, state: 'idle' };
  UI.liveOpen = () => !!(L.dc && L.dc.readyState === 'open');
  const seedOf = () => UI.cfg && UI.cfg.opt ? UI.cfg.opt.seed : null;
  const status = () => { const e = $('#lvst'); if (e) e.innerHTML = UI.liveOpen() ? '🟢 <b>Conectado en directo</b>. Las jugadas se envían solas al terminar tu turno.' : (L.state === 'wait' ? '⏳ Esperando a que el rival complete la conexión…' : L.state === 'closed' ? '⚪ Conexión cerrada. Puedes volver a conectar o seguir con códigos manuales.' : '⚪ Sin conexión directa. El intercambio manual de códigos funciona igual.'); if (UI.S && UI.cfg && UI.cfg.mode === 'net' && UI.renderDock) { try { UI.renderDock(); } catch (e) { } } };
  const send = (o) => { try { if (UI.liveOpen()) { L.dc.send(JSON.stringify(o)); return true; } } catch (e) { } return false; };
  UI.liveSend = () => { if (!UI.liveOpen() || !UI.netLog || UI.netLog.length <= UI.netSent) return false; if (send({ t: 'code', c: UI.netCode() })) { UI.netSent = UI.netLog.length; UI.undo = []; try { UI.save(); } catch (e) { } return true; } return false; };
  const setupDC = (dc) => {
    L.dc = dc; dc.onopen = () => { L.state = 'open'; status(); UI.toast('Conexión directa establecida'); send({ t: 'hi', n: UI.netLog.length, seed: seedOf() }); UI.liveSend(); };
    dc.onclose = () => { L.state = 'closed'; status(); };
    dc.onerror = () => { };
    dc.onmessage = (e) => {
      let m; try { if (typeof e.data !== 'string' || e.data.length > 400000) return; m = JSON.parse(e.data); } catch (x) { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'hi') { if (m.seed != null && seedOf() != null && m.seed !== seedOf()) { UI.toast('La conexión es de otra partida'); return; } if (typeof m.n === 'number' && UI.netLog.length > m.n) send({ t: 'code', c: 'CEA.' + b64e({ f: m.n, a: UI.netLog.slice(m.n) }) }); }
      else if (m.t === 'code' && typeof m.c === 'string' && /^CEA\./.test(m.c) && UI.S && UI.cfg.mode === 'net') { const before = UI.netLog.length; UI.netApply(m.c); if (UI.netLog.length === before && CE.AI.actor(UI.S) !== UI.cfg.seat) send({ t: 'hi', n: UI.netLog.length, seed: seedOf() }); }
    };
  };
  const mkPC = () => { try { if (L.pc) L.pc.close(); } catch (e) { } const pc = L.pc = new RTCPeerConnection({ iceServers: ICE() }); L.state = 'wait';
    pc.onconnectionstatechange = () => { if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) { L.state = 'closed'; status(); } }; return pc; };
  UI.liveClose = () => { try { if (L.dc) L.dc.close(); if (L.pc) L.pc.close(); } catch (e) { } L.dc = null; L.pc = null; L.state = 'idle'; status(); };
  UI.liveHost = async () => { const pc = mkPC(); setupDC(pc.createDataChannel('ce')); const o = await pc.createOffer(); await pc.setLocalDescription(o); await gather(pc); return enc({ t: 'o', sdp: pc.localDescription.sdp, seed: seedOf() }); };
  UI.liveJoin = async (raw) => { const m = await dec(raw); if (m.t !== 'o') throw 0; if (m.seed != null && seedOf() != null && m.seed !== seedOf()) throw new Error('seed'); const pc = mkPC(); pc.ondatachannel = (e) => setupDC(e.channel);
    await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); const a = await pc.createAnswer(); await pc.setLocalDescription(a); await gather(pc); return enc({ t: 'a', sdp: pc.localDescription.sdp, seed: seedOf() }); };
  UI.liveFinish = async (raw) => { const m = await dec(raw); if (m.t !== 'a' || !L.pc) throw 0; await L.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); };
  // actions are sent automatically when the turn changes hands (instead of the "send your code" window)
  const ns0 = UI.netSendModal; UI.netSendModal = function () { if (UI.liveSend()) { UI.refresh(); UI.hint('Esperando al rival…'); return; } return ns0.apply(this, arguments); };
  UI.liveModal = function () {
    const sup = typeof RTCPeerConnection !== 'undefined';
    const m = UI.modal('<h2>Conexión directa 🔌</h2><p class="muted" style="font-size:13px">Conecta los dos dispositivos <b>una sola vez</b> con dos códigos (oferta y respuesta). Después las jugadas viajan solas en tiempo real, sin pegar códigos. Necesitáis tener la app abierta los dos. Si la conexión no se llega a establecer (algunas redes móviles o empresas lo impiden), el intercambio manual de códigos sigue funcionando.</p><div id="lvst" class="pill" style="white-space:normal"></div>' +
      (sup ? '<div class="row" style="flex-wrap:wrap"><button class="btn pri" id="lvh">① Crear conexión (invito yo)</button><button class="btn" id="lvj">② Tengo un código del rival</button>' + (UI.liveOpen() || L.pc ? '<button class="btn ghost" id="lvx">Desconectar</button>' : '') + '</div><div id="lvbox"></div>' : '<p class="muted">Este navegador no admite conexiones directas.</p>') + '<div class="row"><button class="btn" data-close>Cerrar</button></div>');
    status(); if (!sup) return;
    const box = () => $('#lvbox');
    const copyRow = (id, code) => '<input type="text" id="' + id + '" readonly value="' + code + '"><div class="row"><button class="btn sm" data-cp="' + id + '">Copiar código</button></div>';
    const bindCp = () => document.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.cp); if (i) UI.copy(i.value, b); });
    $('#lvh').onclick = async () => { box().innerHTML = '<p class="muted">Creando la oferta…</p>'; try { const code = await UI.liveHost();
        box().innerHTML = '<p><b>Paso 1.</b> Envía este código a tu rival (mensaje, correo…):</p>' + copyRow('lvo', code) + '<p><b>Paso 2.</b> Cuando te devuelva su código de respuesta, pégalo aquí:</p><input type="text" id="lva" placeholder="CEW.…"><div class="row"><button class="btn pri" id="lvf">Conectar</button></div><div class="muted" id="lve" style="color:var(--bad)"></div>'; bindCp(); status();
        $('#lvf').onclick = async () => { try { await UI.liveFinish($('#lva').value); $('#lve').textContent = ''; $('#lvf').disabled = true; $('#lvf').textContent = 'Conectando…'; } catch (e) { $('#lve').textContent = 'Código de respuesta no válido.'; } };
      } catch (e) { box().innerHTML = '<p class="muted" style="color:var(--bad)">No se pudo crear la conexión.</p>'; } };
    $('#lvj').onclick = () => { box().innerHTML = '<p><b>Pega aquí el código que te ha enviado tu rival</b> (empieza por CEW.):</p><input type="text" id="lvi" placeholder="CEW.…"><div class="row"><button class="btn pri" id="lvg">Generar respuesta</button></div><div class="muted" id="lve" style="color:var(--bad)"></div><div id="lvr"></div>';
      $('#lvg').onclick = async () => { $('#lve').textContent = ''; try { $('#lvg').disabled = true; $('#lvr').innerHTML = '<p class="muted">Generando respuesta…</p>'; const code = await UI.liveJoin($('#lvi').value); $('#lvr').innerHTML = '<p><b>Devuélvele este código de respuesta</b> a tu rival. Cuando lo use, la conexión se establecerá sola:</p>' + copyRow('lvo', code); bindCp(); status(); }
        catch (e) { $('#lvg').disabled = false; $('#lvr').innerHTML = ''; $('#lve').textContent = e && e.message === 'seed' ? 'Ese código es de otra partida.' : 'Código no válido.'; } }; };
    if ($('#lvx')) $('#lvx').onclick = () => { UI.liveClose(); UI.closeModalSilent(); };
  };
})();

/* guía paso a paso del modo a distancia */
UI.netGuide = function () {
  const pasos = ['<b>Elegid cómo conectar.</b> Hay dos formas: <b>códigos a mano</b> (siempre funciona) o <b>conexión directa</b> (más cómoda, pero necesita que la red lo permita).', '<b>Quien invita</b> abre «Nueva partida» → modo «A distancia» y crea la partida: se genera un <b>código de invitación</b> (empieza por CEJ). Envíaselo al rival por mensaje o correo.', '<b>El rival</b> abre «Unirme a una partida», pega el código y entra. Cada uno juega con su color; sólo ves la mano propia.', '<b>Códigos a mano:</b> al terminar tu turno aparece tu código de jugadas (CEA). Cópialo y envíaselo; el rival lo pega en «Esperando…» y ve lo que hiciste. Después te devuelve el suyo.', '<b>Conexión directa (opcional):</b> en el menú de pausa, «Conexión directa». Quien invita crea una oferta (CEW), el rival la pega y devuelve una respuesta; al pegarla, las jugadas viajan solas. Solo hace falta una vez.', '<b>Si algo falla:</b> los códigos son a prueba de errores; una jugada ilegal se rechaza. «Reenviar mi código» repite el último. Puedes <b>guardar</b> la partida y retomarla más tarde; si vuelves a conectar, se reenvían las jugadas que falten.'];
  UI.modal('<h2>Cómo jugar a distancia</h2><ol style="padding-left:20px;line-height:1.5">' + pasos.map(t => '<li style="margin-bottom:8px">' + t + '</li>').join('') + '</ol><div class="row"><button class="btn" data-close>Cerrar</button></div>');
};

/* ---------- close button on every dismissible window · manual save · move-by-move replays ---------- */
(function () {
  const $ = s => document.querySelector(s); const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // 1) a ✕ that stays visible at the top of every window that can be dismissed (the long ones used to hide their "Cerrar" at the bottom)
  const modal0 = UI.modal;
  UI.modal = function (html, opt) {
    const m = modal0.call(this, html, opt);
    if (opt && opt.dismiss) { const b = m.querySelector('.mbox'); if (b && !b.querySelector('.mx')) { const x = document.createElement('button'); x.type = 'button'; x.className = 'mx'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '✕'; x.onclick = () => UI.closeModal(); b.insertBefore(x, b.firstChild); } }
    return m;
  };
  // 2) frames: one snapshot after every action (memory) + the last turns persisted with the save
  UI.frames = []; const RP_MAX = 260;
  const snap = (S) => { const lg = S.log, fx = S.fx; S.log = []; S.fx = []; let s; try { s = JSON.stringify(S); } finally { S.log = lg; S.fx = fx; } return s; };
  UI.recFrame = function () {
    const S = UI.S; if (!S || UI.replay) return; const L = UI.frames; const last = L[L.length - 1]; const n = (S.log || []).length;
    if (last && last.n === n && last.t === S.turnNo && last.ph === S.ph && last.pend === !!S.pend) return;
    const prevN = last ? last.n : Math.max(0, n - 1); const txt = (S.log || []).slice(Math.min(prevN, n)).filter(l => !l.start).map(l => ({ m: l.m, p: l.p, sh: l.shade || null }));
    L.push({ t: S.turnNo, p: S.turn, c: S.cycle, n, ph: S.ph, pend: !!S.pend, txt, s: snap(S) });
    if (L.length > RP_MAX) L.splice(0, L.length - RP_MAX);
  };
  const save0 = UI.save;
  UI.save = function () { if (UI.replay) return; try { UI.recFrame(); } catch (e) { } const r = save0.apply(this, arguments); try { UI.persistFrames(); } catch (e) { } return r; };
  UI.persistFrames = function () {
    const gid = UI.cfg && UI.cfg.gid; if (!gid || UI.replay) return; const L = UI.frames; const seen = new Set(), keep = [];
    for (let i = L.length - 1; i >= 0 && keep.length < 14; i--) { if (!seen.has(L[i].t)) { seen.add(L[i].t); keep.unshift(L[i]); } }   // first frame found going backwards = last of each turn; fine for a turn-level history
    if (UI._rpSavedKey === gid + ':' + keep.length + ':' + (keep.length ? keep[keep.length - 1].n : 0)) return; UI._rpSavedKey = gid + ':' + keep.length + ':' + (keep.length ? keep[keep.length - 1].n : 0);
    try { localStorage.setItem('ce_rp_' + gid, JSON.stringify(keep)); } catch (e) { try { localStorage.setItem('ce_rp_' + gid, JSON.stringify(keep.slice(-4))); } catch (e2) { } }
  };
  const start0 = UI.start;
  UI.start = function (S, cfg, rival) { const r0 = UI._loadingFrames; UI.frames = r0 || []; UI._loadingFrames = null; UI.replay = false; UI._rpSavedKey = null; const r = start0.apply(this, arguments); try { UI.recFrame(); } catch (e) { } return r; };
  const load0 = UI.loadSave;
  UI.loadSave = function (id) { try { UI._loadingFrames = JSON.parse(localStorage.getItem('ce_rp_' + id) || 'null'); } catch (e) { UI._loadingFrames = null; } return load0.apply(this, arguments); };
  const del0 = UI.deleteSave; UI.deleteSave = function (id) { try { localStorage.removeItem('ce_rp_' + id); } catch (e) { } return del0.apply(this, arguments); };

  // 3) the viewer
  const bar = () => { let b = $('#rpbar'); if (!b) { b = document.createElement('div'); b.id = 'rpbar'; b.hidden = true; ($('#game') || document.body).appendChild(b); } return b; };
  UI.replayOpen = function () {
    if (UI.cfg && UI.cfg.mode === 'net') { UI.toast('Las repeticiones no están disponibles en partidas en línea'); return; }
    if (UI.frames.length < 2) { UI.toast('Aún no hay jugadas que repetir'); return; }
    UI.closeModalSilent(); clearTimeout(UI.aiT); UI.replay = true; UI.liveS = UI.S; UI.liveSel = [UI.sel, UI.hl, UI.ctx]; UI.sel = null; UI.ctx = null; UI.ghost = null; UI.targets = null; UI.reach = null;
    document.body.classList.add('replaying'); UI.rpI = UI.frames.length - 1; UI.rpPlay = false; UI.rpR = null; UI.rpShow(UI.rpI);
  };
  UI.replayPrev = function () {
    if (UI.cfg && UI.cfg.mode === 'net') { UI.toast('Las repeticiones no están disponibles en partidas en línea'); return; }
    const L = UI.frames, cur = UI.S.turnNo; let t = -1; for (let i = L.length - 1; i >= 0; i--) if (L[i].t < cur) { t = L[i].t; break; }
    if (t < 0) { UI.toast('Aún no hay un turno anterior que repetir'); return; }
    let a = L.findIndex(f => f.t === t), b = a; while (b + 1 < L.length && L[b + 1].t === t) b++; if (a > 0) a--;
    if (b <= a) { UI.toast('El turno anterior no tuvo jugadas visibles'); return; }
    UI.closeModalSilent(); clearTimeout(UI.aiT); UI.rpR = [a, b]; UI.replay = true; UI.liveS = UI.S; UI.liveSel = [UI.sel, UI.hl, UI.ctx]; UI.sel = null; UI.ctx = null; UI.ghost = null; UI.targets = null; UI.reach = null;
    document.body.classList.add('replaying'); UI.rpI = a; UI.rpPlay = true; UI.rpShow(a); UI.rpStep();
  };
  UI.rpShow = function (i) {
    const L = UI.frames; const lo = UI.rpR ? UI.rpR[0] : 0, hi = UI.rpR ? UI.rpR[1] : L.length - 1; i = Math.max(lo, Math.min(hi, i)); UI.rpI = i; const f = L[i];
    const S = JSON.parse(f.s); S.log = []; S.fx = []; UI.S = S; UI.hl = null; const sh = []; f.txt.forEach(x => (x.sh || []).forEach(k => sh.push(k)));
    if (sh.length) { UI.hl = sh.map(k => ({ k, c: 'rgba(255,217,160,.3)', s: '#ffd9a0' })); UI.camTo ? UI.camTo(sh[sh.length - 1], true) : UI.centerSoft && UI.centerSoft(sh[sh.length - 1]); }
    UI.renderTop(); UI.renderSide(); UI.hint(''); UI.dirty = true;
    const b = bar(); b.hidden = false; const pn = (S.players[f.p] || {}).name || '';
    b.innerHTML = '<div class="rpt"><b>🎬 Repetición</b> · jugada ' + (i - lo + 1) + ' / ' + (hi - lo + 1) + ' · ciclo ' + f.c + ' · turno de <span style="color:' + UI.col[f.p] + '">' + esc(pn) + '</span><button class="mx2" id="rpx" aria-label="Cerrar repetición">✕ Cerrar</button></div>' +
      '<div class="rpm">' + (f.txt.length ? f.txt.map(x => '<div style="border-left:3px solid ' + UI.col[x.p] + '">' + esc(x.m) + '</div>').join('') : '<div class="muted">(sin cambios de registro)</div>') + '</div>' +
      '<div class="rpsp"><span class="muted">Velocidad</span><button class="btn' + ((UI.rpSpd || 1) === .5 ? ' pri' : '') + '" id="rph">½×</button><button class="btn' + ((UI.rpSpd || 1) === 1 ? ' pri' : '') + '" id="rp1x">1×</button></div><input type="range" id="rps" min="' + lo + '" max="' + hi + '" value="' + i + '"><div class="rpc"><button class="btn" id="rp0">⏮</button><button class="btn" id="rpt0" title="Turno anterior">⏪</button><button class="btn" id="rpa">◀</button><button class="btn pri" id="rpp">' + (UI.rpPlay ? '⏸' : '▶') + '</button><button class="btn" id="rpn">▶</button><button class="btn" id="rpt1" title="Turno siguiente">⏩</button><button class="btn" id="rp1">⏭</button></div>';
    $('#rpx').onclick = UI.replayClose; $('#rps').oninput = e => { UI.rpPlay = false; UI.rpShow(+e.target.value); };
    $('#rp0').onclick = () => { UI.rpPlay = false; UI.rpShow(lo); }; $('#rp1').onclick = () => { UI.rpPlay = false; UI.rpShow(hi); };
    $('#rph').onclick = () => { UI.rpSpd = .5; UI.rpShow(UI.rpI); }; $('#rp1x').onclick = () => { UI.rpSpd = 1; UI.rpShow(UI.rpI); };
    $('#rpa').onclick = () => { UI.rpPlay = false; UI.rpShow(i - 1); }; $('#rpn').onclick = () => { UI.rpPlay = false; UI.rpShow(i + 1); };
    const jump = d => { let j = i; const t = f.t; if (d < 0) { while (j > lo && L[j].t === t) j--; const t2 = L[j].t; while (j > lo && L[j - 1].t === t2) j--; } else { while (j < hi && L[j].t === t) j++; } UI.rpPlay = false; UI.rpShow(j); };
    $('#rpt0').onclick = () => jump(-1); $('#rpt1').onclick = () => jump(1);
    $('#rpp').onclick = () => { UI.rpPlay = !UI.rpPlay; if (UI.rpPlay && UI.rpI >= hi) UI.rpI = lo - 1; UI.rpShow(Math.max(lo, UI.rpI)); if (UI.rpPlay) UI.rpStep(); };
  };
  UI.rpStep = function () { clearTimeout(UI.rpT); UI.rpT = setTimeout(() => { if (!UI.replay || !UI.rpPlay) return; const hi = UI.rpR ? UI.rpR[1] : UI.frames.length - 1; if (UI.rpI >= hi) { UI.rpPlay = false; UI.rpShow(UI.rpI); return; } UI.rpShow(UI.rpI + 1); UI.rpStep(); }, Math.round(900 / (UI.rpSpd || 1))); };
  UI.replayClose = function () {
    if (!UI.replay) return; clearTimeout(UI.rpT); UI.rpPlay = false; UI.replay = false; UI.rpR = null; UI.S = UI.liveS; UI.liveS = null; const [a, b, c] = UI.liveSel || []; UI.sel = a || null; UI.hl = b || null; UI.ctx = c || null;
    document.body.classList.remove('replaying'); const bb = $('#rpbar'); if (bb) bb.hidden = true; UI.refresh(); UI.tick();
  };
  const tap0 = UI.tap; UI.tap = function () { if (UI.replay) return; return tap0.apply(this, arguments); };
  const tick0 = UI.tick; UI.tick = function () { if (UI.replay) return; return tick0.apply(this, arguments); };
  const ai0 = UI.aiStep; UI.aiStep = function () { if (UI.replay) return; return ai0.apply(this, arguments); };
  const act0 = UI.act0; UI.act0 = function () { if (UI.replay) return; return act0.apply(this, arguments); };
  // 4) buttons: pause menu (save + replay) and the history window
  const pm0 = UI.pauseMenu;
  UI.pauseMenu = function () {
    pm0.apply(this, arguments); const rows = document.querySelectorAll('#modal .mbox .row'); const row = rows[0]; if (!row) return;
    const sv = document.createElement('button'); sv.className = 'btn pri'; sv.id = 'svb'; sv.textContent = '💾 Guardar partida'; const rp = document.createElement('button'); rp.className = 'btn'; rp.id = 'rpb'; rp.textContent = '🎬 Ver repeticiones'; row.insertBefore(rp, row.firstChild); row.insertBefore(sv, row.firstChild);
    sv.onclick = () => { if (UI.cfg.mode === 'net') { UI.save(); UI.toast('Partida guardada en este dispositivo'); return; } UI.save(); UI.toast(UI.S && UI.S.over ? 'La partida ya terminó' : '💾 Partida guardada en este dispositivo'); };
    rp.onclick = () => UI.replayOpen();
  };
  const lm0 = UI.logModal;
  UI.logModal = function () { lm0.apply(this, arguments); const wrap = () => { const r = document.querySelector('#modal .mbox .row'); if (r && !r.querySelector('#lgrp')) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'lgrp'; b.textContent = '🎬 Ver repetición'; b.onclick = () => UI.replayOpen(); r.insertBefore(b, r.firstChild); } }; wrap(); const lst = document.querySelector('#modal'); if (lst) new MutationObserver(wrap).observe(lst, { childList: true, subtree: true }); };
})();

/* ---------- "⋯" menu (secondary map tools) + minimap ---------- */
(function () {
  const $ = s => document.querySelector(s);
  UI.moreMenu = function () {
    const m = UI.modal('<h2>Herramientas</h2><div class="morelist">' +
      '<button class="btn" data-m="rlist">📜 Qué ha hecho el rival</button>' +
      '<button class="btn" data-m="rival">👁 Sombrear jugadas del rival: ' + (UI.showRival ? 'sí' : 'no') + '</button>' +
      '<button class="btn" data-m="tokens">🗺 Fichas del mapa: ' + (UI.hideTokens ? 'ocultas' : 'visibles') + '</button>' +
      '<button class="btn" data-m="faq">❓ FAQ de la próxima acción: ' + (UI.faqArm ? 'activado' : 'desactivado') + '</button>' +
      '<button class="btn" data-m="fit">⌖ Ver todo el mapa</button>' +
      '<button class="btn" data-m="me">🎯 Centrar en mi nigromante</button></div>', { dismiss: true });
    m.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const t = b.dataset.m; UI.closeModalSilent();
      if (t === 'rlist') UI.rivalList();
      else if (t === 'rival') { UI.showRival = !UI.showRival; UI.toast(UI.showRival ? 'Jugadas del rival sombreadas' : 'Sombreado oculto'); UI.refresh(); }
      else if (t === 'tokens') { UI.hideTokens = !UI.hideTokens; UI.toast(UI.hideTokens ? 'Mapa sin fichas' : 'Fichas visibles'); UI.refresh(); }
      else if (t === 'faq') { UI.faqArm = !UI.faqArm; UI.toast(UI.faqArm ? 'FAQ activado: elige una acción y verás sus reglas antes de ejecutarla' : 'FAQ desactivado'); }
      else if (t === 'fit') UI.fit();
      else if (t === 'me') { const S = UI.S, me = UI.cfg.mode === 'net' ? UI.cfg.seat : S.players.findIndex(p => !p.ai); const g = Object.values(S.groups).find(x => x.owner === (me < 0 ? 0 : me) && x.slot === 'N'); if (g) UI.centerOn(g.pos, 1.3); }
      UI.tick && !UI.modalOpen && 0;
    });
  };
  // minimap: tiles as dots, squads as coloured dots, current view as a frame; tap/drag to jump
  let mm, mx;
  const ensure = () => { if (mm) return; const st = $('#stage'); if (!st) return; mm = document.createElement('canvas'); mm.id = 'mm'; st.appendChild(mm); mx = mm.getContext('2d');
    const jump = e => { const r = mm.getBoundingClientRect(); const b = UI.mmB; if (!b) return; const x = b.x0 + (e.clientX - r.left) / r.width * (b.x1 - b.x0), y = b.y0 + (e.clientY - r.top) / r.height * (b.y1 - b.y0); UI.cam.x = x; UI.cam.y = y; UI.dirty = true; e.stopPropagation(); };
    mm.addEventListener('pointerdown', e => { mm.setPointerCapture(e.pointerId); mm.dn = 1; jump(e); }); mm.addEventListener('pointermove', e => { if (mm.dn) jump(e); }); mm.addEventListener('pointerup', () => { mm.dn = 0; }); };
  UI.drawMini = function () {
    const S = UI.S; if (!S || !UI.cv) return; ensure(); if (!mm) return; const r = mm.getBoundingClientRect(); const dpr = 2; if (mm.width !== Math.round(r.width * dpr)) { mm.width = Math.round(r.width * dpr); mm.height = Math.round(r.height * dpr); }
    const ks = Object.keys(S.map.h).filter(k => S.map.h[k].o); if (!ks.length) return; const pts = ks.map(k => CE.px(k, 30));
    let x0 = Math.min(...pts.map(p => p[0])) - 30, x1 = Math.max(...pts.map(p => p[0])) + 30, y0 = Math.min(...pts.map(p => p[1])) - 30, y1 = Math.max(...pts.map(p => p[1])) + 30;
    const W = mm.width, Hh = mm.height; const sc = Math.min(W / (x1 - x0), Hh / (y1 - y0)); const ox = (W - (x1 - x0) * sc) / 2, oy = (Hh - (y1 - y0) * sc) / 2; UI.mmB = { x0: x0 - ox / sc, x1: x1 + ox / sc, y0: y0 - oy / sc, y1: y1 + oy / sc };
    const X = p => (p[0] - x0) * sc + ox, Y = p => (p[1] - y0) * sc + oy; mx.clearRect(0, 0, W, Hh);
    mx.fillStyle = '#6d6068'; pts.forEach(p => { mx.fillRect(X(p) - 1.2, Y(p) - 1.2, 2.4, 2.4); });
    if (S.map.pit) { const p = CE.px(S.map.pit, 30); mx.fillStyle = '#b05cff'; mx.beginPath(); mx.arc(X(p), Y(p), 3.5, 0, 6.3); mx.fill(); }
    Object.values(S.groups).forEach(g => { if (!g.pos) return; const p = CE.px(g.pos, 30); mx.fillStyle = g.owner >= 0 ? UI.col[g.owner] : '#bbb'; mx.beginPath(); mx.arc(X(p), Y(p), g.slot === 'N' ? 3.6 : 2.6, 0, 6.3); mx.fill(); });
    const cz = UI.cam.z, vw = UI.cv.width / UI.dpr / cz, vh = UI.cv.height / UI.dpr / cz; mx.strokeStyle = '#ffd9a0'; mx.lineWidth = 1.5; mx.strokeRect(X([UI.cam.x - vw / 2, 0]), Y([0, UI.cam.y - vh / 2]), vw * sc, vh * sc);
  };
  const draw0 = UI.draw; UI.draw = function () { const r = draw0.apply(this, arguments); try { UI.drawMini(); } catch (e) { } return r; };
})();


/* ---------- mobile UX: hand as a bottom sheet, squad summary, context bar next to the map, haptics ---------- */
(function () {
  const $ = q => document.querySelector(q);
  const mobile = () => window.matchMedia('(max-width:640px) and (orientation:portrait)').matches;
  UI.handOpen = false;
  let scrim = null;
  const ensureScrim = () => { if (scrim) return scrim; scrim = document.createElement('div'); scrim.id = 'hscrim'; scrim.hidden = true; scrim.onclick = () => { UI.handOpen = false; UI.applyHand(); }; ($('#game') || document.body).appendChild(scrim); return scrim; };
  UI.applyHand = function () {
    const el = $('#dock'); if (!el) return; const hand = el.querySelector('.hand'); const h = ensureScrim();
    if (!hand || !mobile()) { h.hidden = true; document.body.classList.remove('handopen'); if (hand) hand.classList.remove('open', 'peek'); const hb = el.querySelector('.hhandle'); if (hb) hb.remove(); return; }
    let hb = el.querySelector('.hhandle');
    if (!hb) { hb = document.createElement('button'); hb.type = 'button'; hb.className = 'hhandle'; hand.parentNode.insertBefore(hb, hand); hb.onclick = () => { UI.handOpen = !UI.handOpen; UI.applyHand(); }; }
    const n = hand.querySelectorAll('.hc').length; const ok = hand.querySelectorAll('.hc.ok').length;
    hb.innerHTML = '<span class="hg"></span><b>🃏 Mano · ' + n + '</b><span class="muted"> · ' + ok + ' jugables</span><span class="chev">' + (UI.handOpen ? '▼' : '▲') + '</span>';
    hand.classList.toggle('open', UI.handOpen); hand.classList.toggle('peek', !UI.handOpen); h.hidden = !UI.handOpen; document.body.classList.toggle('handopen', UI.handOpen);
    if (!hand._cap) { hand._cap = 1; hand.addEventListener('click', e => { if (!UI.handOpen && mobile()) { e.stopPropagation(); e.preventDefault(); UI.handOpen = true; UI.applyHand(); } }, true); }
  };
  const hc0 = UI.handCard; UI.handCard = function () { if (UI.handOpen) { UI.handOpen = false; UI.applyHand(); } return hc0.apply(this, arguments); };
  // squad summary under each squad chip + move the selected-squad panel into a floating bar over the map
  const rd0 = UI.renderDock;
  UI.renderDock = function () {
    const r = rd0.apply(this, arguments); const S = UI.S, el = $('#dock'); if (!S || !el) return r;
    try {
      el.querySelectorAll('.sqc[data-g]').forEach(c => { const g = S.groups[+c.dataset.g]; if (!g || c.querySelector('.sqs')) return; const cr = CE.creatures(S, g); const ac = cr.filter(u => S.cards[u].ac).length; const sp = document.createElement('span'); sp.className = 'sqs'; sp.innerHTML = '<b>' + cr.length + '</b> crit.<br>' + (ac >= cr.length && cr.length ? '✔ actuó' : ac ? ac + '/' + cr.length + ' actuaron' : 'mov ' + (CE.squadMove ? CE.squadMove(S, g) : '')); c.appendChild(sp); });
      let cb = $('#ctxbar'); const box = mobile() && !S.pend ? el.querySelector(':scope > .box') : null;
      if (!cb) { cb = document.createElement('div'); cb.id = 'ctxbar'; ($('#stage') || document.body).appendChild(cb); }
      if (box) { cb.innerHTML = ''; cb.appendChild(box); cb.hidden = false; } else { cb.hidden = true; cb.innerHTML = ''; }
      UI.applyHand();
    } catch (e) { }
    return r;
  };
  window.addEventListener('orientationchange', () => setTimeout(() => { try { UI.renderDock(); } catch (e) { } }, 200));
  // haptics (Android vibrate; iOS 17.4+ via the checkbox-switch trick; both best effort and only inside a user gesture)
  let sw = null; const tick = () => { try { if (navigator.vibrate) { navigator.vibrate(8); return; } if (!sw) { sw = document.createElement('label'); sw.style.cssText = 'position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none'; sw.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(sw); } sw.click(); } catch (e) { } };
  const snd0 = UI.snd; UI.snd = function (t) { try { if (!UI.mute || true) { if (t === 'bad') { navigator.vibrate && navigator.vibrate([18, 40, 18]); } else if (t === 'click') tick(); } } catch (e) { } return snd0.apply(this, arguments); };
})();


/* ===== Stack popup: several eligible tokens on one hex → the tap opens the real cards of each token with an «Elegir» button ===== */
(function () {
  const $ = q => document.querySelector(q);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const inner = UI.tap; UI.forced = null; UI.stkLast = null;
  // tokens of hex k that can be picked by the decision that is open right now (hex-only decisions return none)
  UI.stackElig = function (k) {
    const S = UI.S; if (!S || S.over || S.pend || UI.hideTokens || UI.replay || !UI.isHumanTurn()) return [];
    const here = CE.groupsAt(S, k); if (!here.length) return []; const c = UI.ctx;
    if (c) {
      if (c.t === 'multiG') return here.filter(g => c.elig(S, g)).map(g => g.id);
      if (c.t === 'magT') return (UI.hl || []).some(h => h.k === k) ? here.filter(o => o.owner >= 0 && o.owner !== S.turn).map(o => o.id) : [];
      if (c.t === 'inv') return here.filter(g => c.dests.some(x => x.k !== 'new' && x.g === g.id)).map(g => g.id);
      return [];
    }
    if (S.ph !== 'sq' && S.ph !== 'adj') return [];
    const sg = UI.selGroup();
    if (sg && ((UI.reach && UI.reach.has(k) && S.ph === 'sq') || (sg.canStep && sg.canStep.includes(k)))) return [];   // that tap moves the squad: the hex is the choice
    return here.map(g => g.id);
  };
  const who = g => g.beast ? 'Bestia errante' : g.owner >= 0 ? 'Escuadra ' + esc(g.slot || '') + ' de ' + esc(UI.S.players[g.owner].name) : g.prot ? 'Protector' : 'Monstruos errantes';
  UI.hexBreakdown = function (k) {
    const S = UI.S; if (!S) return; const h = S.map.h[k] || {}; const gs = CE.groupsAt(S, k); const f = S.floor[k];
    const elig = UI.stackElig(k), c = UI.ctx, multi = !!(c && c.t === 'multiG');
    const where = [h.pit ? 'Foso de la Sombra Infinita' : null, h.lair != null ? 'Guarida de ' + esc((S.players[h.lair] || {}).name) : null, h.crystal != null ? 'Cristal Ctónico de ' + esc((S.players[h.crystal] || {}).name) : null, h.steel ? 'Acero (inexcavable)' : null, h.carcass ? 'Cadáver bloqueando el túnel' : null, !(h.o) ? 'Roca sin excavar' : null].filter(Boolean);
    const res = r => r && (r[0] || r[1] || r[2]) ? '<span class="res"><i>⛏ ' + r[0] + '</i><i>🩸 ' + r[1] + '</i><i>🔥 ' + r[2] + '</i></span>' : '';
    const strip = cards => '<div class="stkcards">' + cards.map(u => '<div class="stkc" data-zu="' + u + '" role="img" aria-label="' + esc(CE.def(S, u).name) + '" style="background-image:url(' + UI.cardUrl(S, u) + ')"></div>').join('') + '</div>';
    const grp = g => { const fl = [g.trapped ? 'atrapada' : '', g.dig ? 'excavando' : '', g.inert ? 'inerte' : '', g.prot ? 'protector' : ''].filter(Boolean).join(', ');
      const can = elig.includes(g.id); const on = multi && c.chosen.includes(g.id);
      return '<section class="hbgrp stk' + (on ? ' on' : '') + '"><div class="stkh"><h4>' + who(g) + (fl ? ' <small class="muted">(' + fl + ')</small>' : '') + ' ' + res(g.res) + '</h4>' + (can ? '<button type="button" class="btn pri sm" data-pk="' + g.id + '">' + (multi ? (on ? 'Quitar' : 'Añadir') : 'Elegir') + '</button>' : '') + '</div>' + strip(g.cards) + '</section>'; };
    const html = '<h2>Casilla ' + esc(k) + '</h2>' + (where.length ? '<p class="muted">' + where.join(' · ') + '</p>' : '') + (gs.length ? gs.map(grp).join('') : '<p class="muted">Nadie en esta casilla.</p>') +
      (f && (f.cards.length || (f.res && (f.res[0] || f.res[1] || f.res[2]))) ? '<section class="hbgrp"><h4>En el suelo ' + res(f.res) + '</h4>' + strip(f.cards) + '</section>' : '') + '<p class="muted" style="font-size:12px">Toca una carta para ampliarla.</p>';
    const keep = $('#modal .stkbox') ? ($('#modal .mbox') || {}).scrollTop : 0;
    const m = UI.modal(html, { cls: 'hexbox stkbox' });   // no backdrop dismiss: only the ✕ closes it
    const t0 = performance.now(), box = m.querySelector('.mbox'); if (keep) box.scrollTop = keep;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'mx'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '✕'; x.onclick = ev => { ev.stopPropagation(); if (performance.now() - t0 < 300) return; UI.closeModalSilent(); UI.tick && UI.tick(); }; box.insertBefore(x, box.firstChild);
    ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(n => m.addEventListener(n, e => e.stopPropagation()));
    m.querySelectorAll('[data-zu]').forEach(el => el.onclick = () => UI.zoomCard(+el.dataset.zu));
    m.querySelectorAll('[data-pk]').forEach(b => b.onclick = ev => { ev.stopPropagation(); if (performance.now() - t0 < 300) return; const gid = +b.dataset.pk;
      if (multi) { const i = c.chosen.indexOf(gid); if (i >= 0) c.chosen.splice(i, 1); else c.chosen.push(gid); if (c.onChange) c.onChange(c.chosen.slice()); UI.dirty = true; UI.hexBreakdown(k); return; }
      UI.closeModalSilent(); UI.lastTap = null; UI.stkLast = null; UI.forced = gid; try { inner.call(UI, k, {}); } finally { UI.forced = null; } UI.tick && UI.tick(); });
  };
  UI.tap = function (k, e) {
    const S = UI.S; if (!S || !k || S.over || UI.hideTokens || UI.replay || UI.forced != null) return inner.apply(this, arguments);
    const now = performance.now(), dbl = UI.stkLast && UI.stkLast.k === k && now - UI.stkLast.t < 380; UI.stkLast = { k, t: now };
    if (UI.modalOpen) return inner.apply(this, arguments);
    const c = UI.ctx, elig = UI.stackElig(k);
    if (dbl && (CE.groupsAt(S, k).length || S.floor[k])) { UI.stkLast = null; UI.lastTap = null; UI.hexBreakdown(k); return; }   // double tap: always the popup, eligible or not
    if (c && c.t === 'multiG') { if (elig.length === 1) { const g = elig[0], i = c.chosen.indexOf(g); if (i >= 0) c.chosen.splice(i, 1); else c.chosen.push(g); if (c.onChange) c.onChange(c.chosen.slice()); UI.dirty = true; return; } if (elig.length > 1) { UI.lastTap = null; UI.hexBreakdown(k); } return; }
    if (elig.length >= 2) { UI.lastTap = null; UI.hexBreakdown(k); return; }
    return inner.apply(this, arguments);
  };
})();

/* ---------- v46: AI camera follow, speed, rival-turn video, turn history ---------- */
(function () {
  const $ = q => document.querySelector(q); const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const AI = CE.AI;
  try { UI.spd = +localStorage.getItem('ce_spd') === .5 ? .5 : 1; UI.rpSpd = UI.spd; } catch (e) { UI.spd = 1; }
  /* smooth camera glide to a hex (duration scales with speed) */
  UI.camTo = function (k, keepZoom) {
    if (!k || !UI.cam || !UI.cv) return; const [x, y] = CE.px(k, 30); const c = UI.cam, x0 = c.x, y0 = c.y, z0 = c.z;
    const zt = keepZoom ? z0 : Math.max(z0, .9), dur = 420 / ((UI.replay ? UI.rpSpd : UI.spd) || 1), t0 = performance.now(); const id = UI._camId = (UI._camId || 0) + 1;
    const f = now => { if (UI._camId !== id) return; let u = Math.min(1, (now - t0) / dur); u = u * u * (3 - 2 * u); c.x = x0 + (x - x0) * u; c.y = y0 + (y - y0) * u; c.z = z0 + (zt - z0) * u; UI.dirty = true; if (u < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  /* where is the AI acting? */
  UI.aiFollow = function (S, a, actor) {
    if (!a) return; const G = id => S.groups[id]; let ks = [];
    const add = g => { if (g && g.pos) ks.push(g.pos); };
    switch (a.a) {
      case 'attack': (a.atk || []).slice(0, 1).forEach(id => add(G(id))); add(G(a.tgt)); break;
      case 'crystal': add(G(a.g)); if (S.lair && S.lair[1 - actor] && a.g != null) { } break;
      case 'pass': case 'giveItem': add(G(a.to)); add(G(a.from)); break;
      case 'move': case 'step': case 'hire': case 'dig': case 'use': add(G(a.g)); break;
      default: if (a.g != null) add(G(a.g)); else if (S.lair && S.lair[actor]) ks.push(S.lair[actor].crystal);
    }
    if (!ks.length) return; const k = ks[ks.length - 1];
    UI.hl = [{ k, c: 'rgba(255,217,160,.28)', s: '#ffd9a0' }]; const mine = UI.hl; setTimeout(() => { if (UI.hl === mine) { UI.hl = null; UI.dirty = true; } }, Math.round(900 / UI.spd));
    UI.camTo(k);
  };
  UI.setSpd = function (v) { UI.spd = v; UI.rpSpd = v; try { localStorage.setItem('ce_spd', String(v)); } catch (e) { } };

  /* ----- history of the player's own turn, with rival «luck» points ----- */
  UI.hist = []; UI.histT = -1;
  const nCards = (S, o) => { let n = 0; for (const id in S.groups) { const g = S.groups[id]; if (g.owner === o) n += g.cards.length; } return n; };
  const nRes = (S, o) => { let n = 0; for (const id in S.groups) { const g = S.groups[id]; if (g.owner === o) n += (g.res || []).reduce((a, b) => a + b, 0); } return n; };
  UI.histPre = function (S, a) {
    if (UI.cfg.mode === 'net' || S.over) return null; const actor = AI.actor(S); if (actor !== S.turn || S.players[actor].ai) return null;
    if (UI.histT !== S.turnNo) { UI.hist = []; UI.histT = S.turnNo; }
    let label; try { const M = { attr: 'Elegir atributo de combate', draw: 'Robar cartas', keep: 'Elegir qué carta conservar', discardRes: 'Descartar recursos', startRes: 'Recursos iniciales', conj: 'Conjuración' }; label = M[a.a] || UI.describeAct(a); } catch (e) { label = a.a; }
    return { s: CE.clone(S), rng: S.rng, label, me: actor, fr: UI.frames ? UI.frames.length : 0, n: UI.netLog.length, t: S.turnNo };
  };
  UI.histPost = function (S, a, pre) {
    if (!pre) return; if (S.turnNo !== pre.t || S.turn !== pre.me) { UI.hist = []; return; }
    const p0 = pre.s, me = pre.me, ben = []; 
    for (let o = 0; o < S.players.length; o++) { if (o === me || !S.players[o].alive) continue; const nm = S.players[o].name;
      const lost = nCards(p0, me) - nCards(S, me); if (lost > 0) ben.push('perdiste ' + lost + ' carta' + (lost > 1 ? 's' : '') + ' en juego');
      const h = S.players[o].hand.length - p0.players[o].hand.length; if (h > 0) ben.push(nm + ' ganó ' + h + ' carta' + (h > 1 ? 's' : '') + ' en mano');
      const r = nRes(S, o) - nRes(p0, o); if (r > 0) ben.push(nm + ' ganó ' + r + ' recurso' + (r > 1 ? 's' : '')); }
    const rand = S.rng !== pre.rng, luck = rand && ben.length > 0;
    UI.hist.push({ s: pre.s, label: pre.label, fr: pre.fr, n: pre.n, luck, ben: luck ? Array.from(new Set(ben)).join('; ') : '' });
    if (UI.hist.length > 40) UI.hist.shift();
  };
  UI.histRewind = function (i) {
    const e = UI.hist[i]; if (!e) return; const s = CE.clone(e.s);
    s.rng = (s.rng + 0x9E3779B1 * (1 + Math.floor(Math.random() * 1e6))) >>> 0;   // the dice will not fall the same way again
    UI.hist.length = i; UI.undo = []; UI.netLog.length = Math.min(UI.netLog.length, e.n); if (UI.frames && UI.frames.length > e.fr) UI.frames.length = Math.max(1, e.fr);
    UI.S = s; UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = null; UI.ctx = null; UI.ghost = null; UI.seenFight = s.lastFight; UI.logN = s.log.length; UI.closeModalSilent();
    try { UI.save(); } catch (er) { } UI.refresh(); UI.dirty = true; UI.toast('Vuelves a antes de esa jugada. Los dados no caerán igual.', 4200); UI.tick();
  };
  UI.histOpen = function () {
    const S = UI.S; if (UI.cfg.mode === 'net') { UI.toast('El historial no está disponible en partidas en línea'); return; }
    if (UI.histT !== S.turnNo) { UI.hist = []; UI.histT = S.turnNo; }
    const rows = UI.hist.map((e, i) => e.luck ? '<div class="hrow luck"><div><b>' + (i + 1) + '.</b> ' + esc(e.label) + '<div class="muted">🎲 El rival obtuvo ventaja por azar: ' + esc(e.ben) + '</div></div><button class="btn pri" data-hr="' + i + '">Volver aquí</button></div>' : '<div class="hrow"><div><b>' + (i + 1) + '.</b> ' + esc(e.label) + '</div></div>').join('');
    const any = UI.hist.some(e => e.luck);
    UI.modal('<h2>⏪ Historial de tu turno</h2><p class="muted">Solo puedes volver a una jugada marcada 🎲: aquella cuyo resultado aleatorio dio ventaja al rival. Al deshacerla, el azar se vuelve a tirar y el resultado puede ser distinto.</p><div class="hist">' + (rows || '<p class="muted">Aún no has hecho jugadas en este turno.</p>') + '</div>' + (!any && rows ? '<p class="muted">No hay ningún punto con ventaja aleatoria del rival.</p>' : '') + '<div class="row"><button class="btn" data-close>Cerrar</button></div>', { dismiss: true });
    document.querySelectorAll('[data-hr]').forEach(b => b.onclick = () => UI.histRewind(+b.dataset.hr));
  };
  const bt0 = UI.buildTools;
  UI.buildTools = function () {
    bt0.apply(this, arguments); const T = $('#tools');
    T.insertAdjacentHTML('beforeend', '<button class="iconbtn" data-z="h" title="Historial del turno">⏪</button><button class="iconbtn" data-z="v" title="Repetir el turno anterior">🎬</button><button class="iconbtn" data-z="s" title="Velocidad de la IA">' + (UI.spd === .5 ? '½×' : '1×') + '</button>');
    T.querySelectorAll('[data-z="h"],[data-z="v"],[data-z="s"]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); const z = b.dataset.z;
      if (z === 'h') UI.histOpen(); else if (z === 'v') UI.replayPrev(); else { UI.setSpd(UI.spd === .5 ? 1 : .5); b.textContent = UI.spd === .5 ? '½×' : '1×'; UI.toast('Velocidad de la IA: ' + (UI.spd === .5 ? '½ (lenta)' : 'normal')); } }, true));
  };
})();

/* ---------- v46: visor de PDFs del proyecto (desplegable + buscador de palabras) ---------- */
(function () {
  const $ = q => document.querySelector(q); const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const D = () => window.CE_DOCS || [];
  let cur = { d: 0, p: 0, z: 1, q: '', hits: [], hi: -1 };
  const wordsNorm = (doc, pi) => { const pg = doc.p[pi]; if (!pg._n) pg._n = pg.w.map(w => norm(w[0]).replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')); return pg._n; };
  /* all matches of the query (words in sequence, each containing its token) in one page → [{i, len}] */
  const pageHits = (doc, pi, toks) => { const nw = wordsNorm(doc, pi), out = []; if (!toks.length) return out;
    for (let i = 0; i + toks.length <= nw.length; i++) { let ok = true; for (let j = 0; j < toks.length; j++) if (!nw[i + j] || !nw[i + j].includes(toks[j])) { ok = false; break; } if (ok) out.push({ i, len: toks.length }); } return out; };
  const snippet = (doc, pi, h) => { const w = doc.p[pi].w; const a = Math.max(0, h.i - 6), b = Math.min(w.length, h.i + h.len + 8); return w.slice(a, b).map((x, k) => (a + k >= h.i && a + k < h.i + h.len) ? '<mark>' + esc(x[0]) + '</mark>' : esc(x[0])).join(' '); };
  const search = q => { const toks = norm(q).split(/\s+/).map(t => t.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')).filter(Boolean); const res = [];
    if (toks.length) D().forEach((doc, di) => { for (let pi = 0; pi < doc.n; pi++) pageHits(doc, pi, toks).forEach(h => res.push({ d: di, p: pi, h })); }); return { toks, res }; };
  const root0 = () => $('#docv');
  UI.docsOpen = function (di, pi, q) {
    if (!D().length) { UI.toast('Documentos no disponibles'); return; }
    try { UI.closeModalSilent(); } catch (e) { }
    let v = root0(); if (!v) { v = document.createElement('div'); v.id = 'docv'; document.body.appendChild(v); }
    v.hidden = false; document.body.classList.add('docv-open');
    cur.d = di == null ? cur.d : di; cur.p = pi == null ? cur.p : pi; cur.q = q == null ? cur.q : q;
    v.innerHTML = '<div class="dv-top"><button class="iconbtn" id="dvx" aria-label="Cerrar">✕</button><select id="dvsel" aria-label="Documento">' + D().map((d, i) => '<option value="' + i + '"' + (i === cur.d ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</select></div>' +
      '<div class="dv-bar"><input type="search" id="dvq" placeholder="Buscar palabras en todos los PDF…" autocomplete="off" value="' + esc(cur.q) + '"><button class="btn" id="dvp" aria-label="Resultado anterior">▲</button><button class="btn" id="dvn" aria-label="Resultado siguiente">▼</button><button class="btn" id="dvl">Lista</button></div>' +
      '<div class="dv-info" id="dvi"></div><div class="dv-list" id="dvlist" hidden></div>' +
      '<div class="dv-view" id="dvview"><div class="dv-pg" id="dvpg"></div></div>' +
      '<div class="dv-nav"><button class="btn" id="dvp0" aria-label="Página anterior">‹</button><span id="dvpn"></span><button class="btn" id="dvp1" aria-label="Página siguiente">›</button><span class="dv-sp"></span><button class="btn" id="dvzm">－</button><button class="btn" id="dvzp">＋</button></div>';
    $('#dvx').onclick = UI.docsClose;
    $('#dvsel').onchange = e => { cur.d = +e.target.value; cur.p = 0; draw(); };
    let tm; $('#dvq').oninput = e => { clearTimeout(tm); tm = setTimeout(() => runSearch(e.target.value, true), 250); };
    $('#dvq').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); stepHit(1); e.target.blur(); } };
    $('#dvn').onclick = () => stepHit(1); $('#dvp').onclick = () => stepHit(-1);
    $('#dvl').onclick = () => { const l = $('#dvlist'); l.hidden = !l.hidden; };
    $('#dvp0').onclick = () => go(cur.p - 1); $('#dvp1').onclick = () => go(cur.p + 1);
    $('#dvzm').onclick = () => zoom(-.35); $('#dvzp').onclick = () => zoom(.35);
    const view = $('#dvview'); let sx = null, sy = null;
    view.addEventListener('touchstart', e => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } else sx = null; }, { passive: true });
    view.addEventListener('touchend', e => { if (sx == null || cur.z > 1.05) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) go(cur.p + (dx < 0 ? 1 : -1)); sx = null; }, { passive: true });
    view.addEventListener('dblclick', () => zoom(cur.z > 1.05 ? 1 - cur.z : 1));
    if (cur.q) runSearch(cur.q, false); else draw();
  };
  UI.docsClose = function () { const v = root0(); if (v) v.hidden = true; document.body.classList.remove('docv-open'); };
  const zoom = d => { cur.z = Math.max(1, Math.min(3.2, cur.z + d)); const pg = $('#dvpg'); if (pg) pg.style.width = (cur.z * 100) + '%'; };
  const go = p => { const doc = D()[cur.d]; cur.p = Math.max(0, Math.min(doc.n - 1, p)); draw(); };
  const runSearch = (q, jump) => { cur.q = q; const r = search(q); cur.toks = r.toks; cur.hits = r.res; cur.hi = -1;
    if (jump && cur.hits.length) { let k = cur.hits.findIndex(h => h.d === cur.d && h.p >= cur.p); if (k < 0) k = 0; cur.hi = k; cur.d = cur.hits[k].d; cur.p = cur.hits[k].p; $('#dvsel').value = cur.d; }
    else if (cur.hits.length && !jump) { const k = cur.hits.findIndex(h => h.d === cur.d && h.p === cur.p); cur.hi = k; }
    draw(); };
  const stepHit = s => { if (!cur.hits.length) return; cur.hi = (cur.hi + s + cur.hits.length) % cur.hits.length; const h = cur.hits[cur.hi]; cur.d = h.d; cur.p = h.p; $('#dvsel').value = cur.d; draw(); };
  const draw = () => {
    const doc = D()[cur.d]; if (!doc) return; const pg = doc.p[cur.p], el = $('#dvpg'); if (!el) return;
    const src = UI.asset ? UI.asset('img/doc/' + doc.id + '-' + String(cur.p + 1).padStart(2, '0') + '.webp') : 'img/doc/' + doc.id + '-' + String(cur.p + 1).padStart(2, '0') + '.webp';
    let hl = ''; if (cur.q && cur.toks && cur.toks.length) { const hs = pageHits(doc, cur.p, cur.toks); const act = cur.hi >= 0 ? cur.hits[cur.hi] : null;
      hs.forEach(h => { const isA = act && act.d === cur.d && act.p === cur.p && act.h.i === h.i; for (let k = 0; k < h.len; k++) { const w = pg.w[h.i + k]; hl += '<i class="' + (isA ? 'act' : '') + '" style="left:' + (w[1] / 10) + '%;top:' + (w[2] / 10) + '%;width:' + ((w[3] - w[1]) / 10) + '%;height:' + ((w[4] - w[2]) / 10) + '%"></i>'; } }); }
    el.style.width = (cur.z * 100) + '%'; el.style.aspectRatio = pg.ar; el.innerHTML = '<img alt="Página ' + (cur.p + 1) + '" src="' + src + '" draggable="false">' + hl;
    $('#dvpn').textContent = (cur.p + 1) + ' / ' + doc.n;
    const info = $('#dvi'); info.textContent = cur.q ? (cur.hits.length ? 'Resultado ' + (cur.hi >= 0 ? cur.hi + 1 : '–') + ' de ' + cur.hits.length + ' (en todos los PDF)' : 'Sin resultados') : 'Elige el documento arriba o busca una palabra.';
    const L = $('#dvlist'); L.innerHTML = cur.hits.slice(0, 200).map((h, i) => '<button class="dv-r' + (i === cur.hi ? ' on' : '') + '" data-i="' + i + '"><b>' + esc(D()[h.d].id === 'faq' ? 'FAQ' : 'Reglamento') + ' · pág. ' + (h.p + 1) + '</b> ' + snippet(D()[h.d], h.p, h.h) + '</button>').join('') + (cur.hits.length > 200 ? '<p class="muted">Mostrando 200 de ' + cur.hits.length + '.</p>' : '');
    L.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { cur.hi = +b.dataset.i; const h = cur.hits[cur.hi]; cur.d = h.d; cur.p = h.p; $('#dvsel').value = cur.d; L.hidden = true; draw(); });
    $('#dvview').scrollTop = 0; const a = el.querySelector('i.act') || el.querySelector('i'); if (a && cur.z > 1) a.scrollIntoView({ block: 'center', inline: 'center' });
    const nx = doc.p[cur.p + 1] && new Image(); if (nx) nx.src = src.replace(/-(\d+)\.webp/, (m, n) => '-' + String(+n + 1).padStart(2, '0') + '.webp');
  };
  /* puntos de entrada: menú de la partida, ventana de reglas */
  const pm0 = UI.pauseMenu; UI.pauseMenu = function () { const r = pm0.apply(this, arguments); const row = document.querySelector('#modal .row'); if (row && !$('#pdfb')) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'pdfb'; b.textContent = '📕 Reglamento y FAQ (PDF)'; b.onclick = () => UI.docsOpen(); row.appendChild(b); } return r; };
  const rm0 = UI.rulesModal; UI.rulesModal = function () { const r = rm0.apply(this, arguments); const row = document.querySelector('#modal .row'); if (row && !$('#pdfb')) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'pdfb'; b.textContent = '📕 Ver los PDF'; b.onclick = () => UI.docsOpen(); row.insertBefore(b, row.firstChild); } return r; };
})();
