/* Cave Evil digital – board renderer, input, dock */
(function (root) {
'use strict';
const CE = root.CE; const { key, pk, nb, dist } = CE;
const UI = root.UI = { cam: { x: 0, y: 0, z: 1 }, sel: null, ctx: null, ghost: null, ghostI: 0, rival: null, showRival: true, viewer: 0, pulse: 0, anim: [], hintTxt: '' };
const H = 30;                                   // hex radius in world units
const $ = (s) => document.querySelector(s);
UI.$ = $;
UI.col = ['#e8663c', '#4fc3d4', '#e6c82e', '#c78be8'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
UI.esc = esc;

/* ---------- images ---------- */
const IMG = {};
UI.img = function (p) {
  if (IMG[p]) return IMG[p].ok ? IMG[p].im : null;
  const im = new Image(); IMG[p] = { im, ok: false }; im.onload = () => { IMG[p].ok = true; UI.dirty = true; }; im.src = UI.asset('img/' + p + '.webp'); return null;
};
UI.asset = (path) => (root.__ASSETS && root.__ASSETS[path]) || path;   // single-file offline build embeds every image
UI.cardUrl = (S, u) => UI.asset('img/' + CE.def(S, u).img + '.webp');
UI.defUrl = (d) => UI.asset('img/' + d.img + '.webp');

/* ---------- geometry ---------- */
const hexPath = (ctx, x, y, s) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); const px = x + s * Math.cos(a), py = y + s * Math.sin(a); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); };
const w2s = (x, y) => { const c = UI.cv; return [(x - UI.cam.x) * UI.cam.z + c.width / 2 / UI.dpr, (y - UI.cam.y) * UI.cam.z + c.height / 2 / UI.dpr]; };
const s2w = (x, y) => { const c = UI.cv; return [(x - c.width / 2 / UI.dpr) / UI.cam.z + UI.cam.x, (y - c.height / 2 / UI.dpr) / UI.cam.z + UI.cam.y]; };
const hexPx = (k) => CE.px(k, H);
UI.hexAt = function (sx, sy) {
  const [wx, wy] = s2w(sx, sy); const q = (Math.sqrt(3) / 3 * wx - wy / 3) / H, r = (2 / 3 * wy) / H;
  let x = q, z = r, y = -x - z; let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
  const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return key(rx, rz);
};
UI.centerOn = function (k, z) { const [x, y] = hexPx(k); UI.cam.x = x; UI.cam.y = y; if (z) UI.cam.z = z; UI.dirty = true; };
UI.fit = function () {
  const S = UI.S; let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  Object.keys(S.map.h).forEach(k => { const h = S.map.h[k]; if (!h.o && !h.steel) return; const [x, y] = hexPx(k); mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); });
  const w = UI.cv.width / UI.dpr, h = UI.cv.height / UI.dpr; UI.cam.x = (mnx + mxx) / 2; UI.cam.y = (mny + mxy) / 2;
  UI.cam.z = Math.min(w / (mxx - mnx + 3 * H), h / (mxy - mny + 3 * H)); UI.dirty = true;
};

/* ---------- drawing ---------- */
const TCOL = { pit: '#2c2028', tunnel: '#3b3036', alcove: '#443339', crook: '#41343b', antechamber: '#4a3941', greathall: '#4e3239', throneroom: '#3f2c4b', shrine: '#304a40', temple: '#4c4a2c', single: '#3b3036', lair: '#521f26' };
const RES = [['#d6c27a', 'M'], ['#c0262f', 'G'], ['#a077e0', 'S']];
/* ---------- original module art: which image / rotation fits a placed tile ---------- */
UI.R0 = 91.2 / Math.sqrt(3);   // hex radius in module-image pixels
UI.ARTV = { alcove: ['Alcove_1', 'Alcove_2'], antechamber: ['Antechamber_1', 'Antechamber_2'], crook: ['Crook_1', 'Crook_2'], greathall: ['Great_hall_1', 'Great_hall_2', 'Great_hall_3', 'Great_hall_4'], throneroom: ['Throneroom_1', 'Throneroom_2', 'Throneroom_3'],
  tunnel: Array.from({ length: 13 }, (_, i) => 'Tunnel_' + (i + 1)), single: Array.from({ length: 8 }, (_, i) => 'single_' + (i + 1)), shrine: ['Shrine_1'], temple: ['Temple_1'] };
const ARTC = {};
UI.tileArt = function (names, cells, seed) {
  if (!names || !CE.ART) return null; const ck = names.length + '|' + seed + '|' + cells.join(';'); if (ck in ARTC) return ARTC[ck];
  const norm = (l) => { let m = l[0]; for (const c of l) if (c[0] < m[0] || c[0] === m[0] && c[1] < m[1]) m = c; return [m, l.map(c => c[0] + ',' + c[1] + '').map((x, i) => (l[i][0] - m[0]) + ',' + (l[i][1] - m[1])).sort().join('|')]; };
  const pl = cells.map(CE.pk), [pm, pn] = norm(pl); let res = null;
  const base = ((seed * 7 + 3) % names.length + names.length) % names.length;
  for (let vi = 0; vi < names.length && !res; vi++) { const n = names[(base + vi) % names.length], A = CE.ART[n]; if (!A || A.c.length !== pl.length) continue;
    for (let mir = 0; mir < 2 && !res; mir++) for (let rot = 0; rot < 6 && !res; rot++) {
      const tl = A.c.map(c => { const v = mir ? CE.mirHex(c[0], c[1]) : c; return CE.rotHex(v[0], v[1], rot); }); const [tm, tn] = norm(tl);
      if (tn === pn) res = { n, rot, mir, k: CE.key(tl[0][0] - tm[0] + pm[0], tl[0][1] - tm[1] + pm[1]) }; } }
  return ARTC[ck] = res;
};

UI.draw = function () {
  const S = UI.S; if (!S) return; const cv = UI.cv, ctx = UI.ctx2; const dpr = UI.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cv.width / dpr, cv.height / dpr);
  ctx.fillStyle = '#0a0709'; ctx.fillRect(0, 0, cv.width / dpr, cv.height / dpr);
  const bg = UI.img('ui/map_bg'); if (bg) { ctx.globalAlpha = .13; ctx.drawImage(bg, 0, 0, cv.width / dpr, cv.height / dpr); ctx.globalAlpha = 1; }
  ctx.save(); const z = UI.cam.z; const [ox, oy] = w2s(0, 0); ctx.translate(ox, oy); ctx.scale(z, z);
  ctx.translate(-0, -0); // world origin at (0,0)
  const t = UI.pulse;
  // rock grid
  ctx.lineWidth = 1 / z; ctx.strokeStyle = '#1b1418'; ctx.fillStyle = '#100c0f';
  const ART = CE.ART, MP = ART && ART._map, mapIm = MP ? UI.img('ui/map_main') : null;
  if (mapIm) {   // original module map (rock, hex grid, pit room); collapsed spaces are darkened
    const sc = (H / UI.R0) / MP.s; ctx.drawImage(mapIm, -MP.px * sc, -MP.py * sc, MP.w * sc, MP.h * sc);
    for (const k of Object.keys(S.map.h)) { const h = S.map.h[k]; if (h.o || h.steel || !h.col) continue; const [x, y] = hexPx(k); hexPath(ctx, x, y, H); ctx.fillStyle = 'rgba(8,5,7,.72)'; ctx.fill(); }
  } else {
    const R = 17; for (const k of CE.disc('0,0', R)) { const h = S.map.h[k]; if (h && (h.o || h.steel)) continue; const [x, y] = hexPx(k); hexPath(ctx, x, y, H); if (h && h.col) { ctx.fillStyle = '#17110f'; ctx.fill(); ctx.fillStyle = '#100c0f'; } else ctx.fill(); ctx.stroke(); }
  }
  // original tile art (matched to each tile's shape and rotation); covered spaces skip the flat fill below
  const cov = new Set();
  if (mapIm) {
    for (const k of Object.keys(S.map.h)) { const h = S.map.h[k]; if (!h.steel) continue; const [x, y] = hexPx(k); hexPath(ctx, x, y, H); ctx.fillStyle = 'rgba(18,16,20,.9)'; ctx.fill(); }
    const put = (names, cells, seed) => { const pl = UI.tileArt(names, cells, seed); if (!pl) return; const im = UI.img('t/' + pl.n); if (!im) return; cells.forEach(k => cov.add(k)); const [x, y] = hexPx(pl.k), u = H / UI.R0, A = ART[pl.n];
      ctx.save(); ctx.translate(x, y); ctx.rotate(pl.rot * Math.PI / 3); if (pl.mir) ctx.scale(1, -1); ctx.drawImage(im, -A.ax * u, -A.ay * u, A.w * u, A.h * u); ctx.restore(); };
    (S.map.tiles || []).forEach(tl => put(UI.ARTV[tl.type], tl.cells, tl.id));
    (S.lair || []).forEach((L, p) => put([L.art || 'Lair_' + (p + 1)], L.cells, p));
  }
  // open hexes
  for (const k of Object.keys(S.map.h)) {
    const h = S.map.h[k]; const [x, y] = hexPx(k);
    if (h.steel && mapIm) continue;
    if (h.steel) { hexPath(ctx, x, y, H); ctx.fillStyle = '#26252b'; ctx.fill(); ctx.strokeStyle = '#4a4850'; ctx.lineWidth = 1.5 / z; ctx.stroke(); ctx.strokeStyle = '#33313a'; ctx.beginPath(); ctx.moveTo(x - H * .5, y + H * .3); ctx.lineTo(x + H * .4, y - H * .4); ctx.stroke(); continue; }
    if (!h.o) continue;
    if (!(mapIm && (cov.has(k) || h.tt === 'pit'))) { hexPath(ctx, x, y, H); ctx.fillStyle = h.lair != null ? (h.lair === 0 ? '#4d2318' : '#173a42') : (TCOL[h.tt] || '#3b3036'); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1 / z; ctx.stroke(); }
    if (h.pit && S.aw && S.aw.pitOpen && h.tt === 'pit' && UI.img('m/pit_marker')) { const pm = UI.img('m/pit_marker'), ph = H * 1.5, pw = ph * pm.width / pm.height; ctx.drawImage(pm, x - pw / 2, y - ph * .78, pw, ph); }
    if (h.pit) { const g = ctx.createRadialGradient(x, y, 1, x, y, H); g.addColorStop(0, '#000'); g.addColorStop(.6, '#2a0a30'); g.addColorStop(1, 'rgba(120,30,160,.0)'); ctx.fillStyle = g; hexPath(ctx, x, y, H); ctx.fill(); ctx.strokeStyle = 'rgba(190,100,255,' + (.5 + .3 * Math.sin(t / 400)) + ')'; ctx.lineWidth = 2 / z; ctx.beginPath(); ctx.arc(x, y, H * .55, 0, 6.3); ctx.stroke(); }
    if (h.crystal != null) { ctx.fillStyle = UI.col[h.crystal]; ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(x, y - H * .55); ctx.lineTo(x + H * .3, y); ctx.lineTo(x, y + H * .55); ctx.lineTo(x - H * .3, y); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1 / z; ctx.stroke(); }
  }
  // tile outlines
  ctx.strokeStyle = 'rgba(236,227,210,.10)'; ctx.lineWidth = 2 / z;
  // reach highlight, targets, ghost
  if (UI.reach) UI.reach.forEach((v, k) => { const [x, y] = hexPx(k); hexPath(ctx, x, y, H * .94); ctx.fillStyle = 'rgba(127,196,107,.28)'; ctx.fill(); ctx.strokeStyle = 'rgba(127,196,107,.9)'; ctx.lineWidth = 1.5 / z; ctx.stroke(); });
  (S.gas || []).forEach(gz => gz.cells.forEach(k => { const [x, y] = hexPx(k); hexPath(ctx, x, y, H * .96); ctx.fillStyle = 'rgba(150,200,70,' + (.28 + .08 * Math.sin(t / 300)) + ')'; ctx.fill(); ctx.strokeStyle = 'rgba(170,220,90,.8)'; ctx.lineWidth = 1.5 / z; ctx.stroke(); }));
  (UI.hl || []).forEach(h => { const [x, y] = hexPx(h.k); hexPath(ctx, x, y, H * .94); ctx.fillStyle = h.c || 'rgba(232,128,31,.3)'; ctx.fill(); ctx.strokeStyle = h.s || '#e8801f'; ctx.lineWidth = 2 / z; ctx.stroke(); });
  if (UI.ghost) UI.ghost.forEach(k => { const [x, y] = hexPx(k); hexPath(ctx, x, y, H * .96); ctx.fillStyle = 'rgba(232,128,31,' + (.35 + .15 * Math.sin(t / 250)) + ')'; ctx.fill(); ctx.strokeStyle = '#ffb25a'; ctx.lineWidth = 2 / z; ctx.stroke(); });
  // rival trail (Imperial-Struggle style shading)
  { const RV = UI.showRival && !UI.hideTokens ? UI.rvNow() : null;
  if (RV) {
    const cl = (p) => UI.col[p] || '#ddd';
    RV.cells.forEach(([k, p]) => { const rc = cl(p); const [x, y] = hexPx(k); hexPath(ctx, x, y, H * .98); ctx.fillStyle = rc + '33'; ctx.fill(); ctx.setLineDash([4 / z, 3 / z]); ctx.strokeStyle = rc; ctx.lineWidth = 1.6 / z; ctx.stroke(); ctx.setLineDash([]); });
    ctx.lineWidth = 2.5 / z;
    RV.moves.forEach((m, mi) => { const rc = cl(m.p); ctx.strokeStyle = rc; ctx.fillStyle = rc; ctx.lineWidth = 2.5 / z; const pts = (m.path && m.path.length > 1 ? m.path : [m.from, m.to]).map(hexPx); if (m.from === m.to) return;
      ctx.globalAlpha = .8; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      pts.slice(1, -1).forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3 / z, 0, 6.3); ctx.fill(); });
      const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1]; const a = Math.atan2(y2 - y1, x2 - x1); ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 11 * Math.cos(a - .4), y2 - 11 * Math.sin(a - .4)); ctx.lineTo(x2 - 11 * Math.cos(a + .4), y2 - 11 * Math.sin(a + .4)); ctx.closePath(); ctx.fill();
      const [sx, sy] = pts[0]; ctx.beginPath(); ctx.arc(sx, sy, 7 / z, 0, 6.3); ctx.lineWidth = 2 / z; ctx.stroke(); ctx.lineWidth = 2.5 / z; ctx.globalAlpha = 1; });
    (RV.acts || []).forEach((a, i) => { if (!a.cells.length) return; const rc = cl(a.p); const [x, y] = hexPx(a.cells[a.cells.length - 1]); const r = 8 / z; ctx.globalAlpha = .95; ctx.beginPath(); ctx.arc(x + H * .5, y - H * .5, r, 0, 6.3); ctx.fillStyle = rc; ctx.fill(); ctx.fillStyle = '#000'; ctx.font = 'bold ' + (10 / z) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x + H * .5, y - H * .5); ctx.globalAlpha = 1; });
    if (UI.rivalFocus && performance.now() - UI.rivalFocus.t < 2500) UI.rivalFocus.cells.forEach(k => { const [x, y] = hexPx(k); hexPath(ctx, x, y, H * 1.05); ctx.strokeStyle = '#fff'; ctx.lineWidth = (3 + 2 * Math.sin(t / 120)) / z; ctx.stroke(); UI.dirty = true; });
  } }
  // floor
  for (const k of (UI.hideTokens ? [] : Object.keys(S.floor))) {
    const f = S.floor[k]; const [x, y] = hexPx(k); let i = 0;
    for (let r = 0; r < 3; r++) if (f.res[r]) { const ang = i++ * 2.1 + .6; const px = x + Math.cos(ang) * H * .38, py = y + Math.sin(ang) * H * .38 + H * .08; const n = f.res[r], tier = n >= 5 ? 5 : n >= 3 ? 3 : 1, tk = UI.img('m/' + ['metal', 'gore', 'soul'][r] + '_' + tier);
      if (tk) { const sz = H * .56; ctx.drawImage(tk, px - sz / 2, py - sz / 2, sz, sz); ctx.strokeStyle = '#000'; ctx.lineWidth = 1 / z; ctx.strokeRect(px - sz / 2, py - sz / 2, sz, sz); if (n !== tier) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(px + sz * .42, py + sz * .42, H * .17, 0, 6.3); ctx.fill(); ctx.strokeStyle = RES[r][0]; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '700 ' + H * .24 + 'px Barlow Condensed, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, px + sz * .42, py + sz * .42 + .5); } }
      else { ctx.fillStyle = RES[r][0]; ctx.beginPath(); ctx.arc(px, py, H * .17, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1 / z; ctx.stroke(); ctx.fillStyle = '#000'; ctx.font = '700 ' + H * .22 + 'px Barlow Condensed, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.res[r], px, py + .5); } }
    if (f.cards.length) { ctx.fillStyle = '#d9cdb4'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1 / z; ctx.fillRect(x - H * .12, y - H * .66, H * .26, H * .36); ctx.strokeRect(x - H * .12, y - H * .66, H * .26, H * .36); ctx.fillStyle = '#000'; ctx.font = '700 ' + H * .22 + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.cards.length, x + H * .01, y - H * .47); }
  }
  // eyes of the statue
  if (S.aw.eyes && S.aw.eyes.pos && !UI.hideTokens) { const [x, y] = hexPx(S.aw.eyes.pos); const ey = UI.img('m/glow'); if (ey) ctx.drawImage(ey, x - H * .3, y - H * .3, H * .6, H * .6); else { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(x, y, H * .22, 0, 6.3); ctx.fill(); } }
  // groups
  const tokenPos = (g) => { const an = UI.anim.find(a => a.g === g.id); if (an) { let f = Math.max(0, Math.min(1, (performance.now() - an.t0) / an.dur)); f = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f);   // ease in-out over the whole route
      const n = an.path.length - 1; const i = Math.min(n - 1, Math.floor(f * n)); const p1 = hexPx(an.path[i]), p2 = hexPx(an.path[i + 1]); const ff = f * n - i; return [p1[0] + (p2[0] - p1[0]) * ff, p1[1] + (p2[1] - p1[1]) * ff]; } return hexPx(g.pos); };
  UI.anim = UI.anim.filter(a => performance.now() - a.t0 < a.dur + 30);
  const grps = Object.values(S.groups).filter(g => g.pos && !UI.hideTokens).sort((a, b) => (a.beast ? 1 : 0) - (b.beast ? 1 : 0));
  for (const g of grps) {
    const [x, y] = tokenPos(g); const cr = CE.creatures(S, g); const top = cr[0] != null ? cr[0] : g.cards[0];
    const big = g.beast ? 1.15 : 0.78; const rad = H * big;
    const own = g.owner >= 0; const col = own ? UI.col[g.owner] : g.beast ? '#ff4a4a' : g.prot ? '#e6c35a' : '#9a8f87';
    const selected = UI.sel && UI.sel.gid === g.id;
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.3); ctx.fillStyle = '#000'; ctx.fill(); ctx.clip();
    if (top != null) { const im = UI.img(CE.def(S, top).img); if (im) { const sw = im.width, sh = im.height; ctx.drawImage(im, sw * .1, sh * .08, sw * .8, sw * .8, x - rad, y - rad, rad * 2, rad * 2); } }
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.3); ctx.lineWidth = (own ? 3.5 : 2.5) / z * z / z * z; ctx.lineWidth = own ? 3.2 : 2.4; ctx.strokeStyle = col; ctx.stroke();
    if (g.inert) { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]); }
    if (selected) { ctx.beginPath(); ctx.arc(x, y, rad + 4 + 2 * Math.sin(t / 200), 0, 6.3); ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2.2; ctx.stroke(); }
    if (g.owner >= 0) { // slot tag
      const mk = g.slot ? UI.img('m/sq' + Math.min(2, g.owner) + '_' + g.slot) : null;   // the module's squad marker (red / grey / yellow) when loaded
      if (mk) { const mh = H * .72, mw = mh * mk.width / mk.height, mx = x - rad * .72, my = y - rad * .72; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx, my, mh * .58, 0, 6.3); ctx.fill(); ctx.fillStyle = '#0b0809'; ctx.beginPath(); ctx.arc(mx, my, mh * .5, 0, 6.3); ctx.fill(); ctx.drawImage(mk, mx - mw / 2, my - mh / 2, mw, mh); }
      else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - rad * .72, y - rad * .72, H * .27, 0, 6.3); ctx.fill(); ctx.fillStyle = '#000'; ctx.font = '700 ' + H * .34 + 'px Barlow Condensed,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(g.slot || '', x - rad * .72, y - rad * .72 + .5); }
      const acted = cr.length && cr.every(u => S.cards[u].ac); if (acted && g.owner === S.turn) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.3); ctx.fill(); }
    }
    if (cr.length > 1) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x + rad * .72, y + rad * .72, H * .24, 0, 6.3); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '700 ' + H * .3 + 'px Barlow Condensed,sans-serif'; ctx.fillText(cr.length, x + rad * .72, y + rad * .72 + .5); }
    if (g.dig) { const rk = UI.img('m/rock'); if (rk && g.dig.rocks > 0) { const rw = H * .5, rh = rw * rk.height / rk.width; for (let i = 0; i < Math.min(3, g.dig.rocks); i++) ctx.drawImage(rk, x + rad * .35 + i * rw * .22, y - rad * .95 - i * rh * .35, rw, rh); ctx.fillStyle = '#fff'; ctx.font = '700 ' + H * .3 + 'px Barlow Condensed,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.dig.rocks, x + rad * .95, y - rad * .55); } else { ctx.fillStyle = '#e8801f'; ctx.font = '700 ' + H * .4 + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⛏', x + rad * .7, y - rad * .7); } }
    if (g.eyes || (S.aw.eyes && S.aw.eyes.g === g.id)) { const ey = UI.img((S.aw.eyes && S.aw.eyes.g === g.id && !g.eyes) ? 'm/glow' : 'm/eye'); if (ey) ctx.drawImage(ey, x - H * .21, y + rad * .9 - H * .21, H * .42, H * .42); else { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(x, y + rad * .9, H * .18, 0, 6.3); ctx.fill(); } }
    if (g.frozen || g.trapped) { ctx.fillStyle = '#9fe'; ctx.font = '700 ' + H * .4 + 'px sans-serif'; ctx.fillText(g.trapped ? '⚠' : '❄', x - rad * .7, y + rad * .7); }
  }
  (S.gates || []).forEach(gt => { if (UI.hideTokens) return; const [x, y] = hexPx(gt.pos); const im = UI.img('m/gate'); const col = UI.col[gt.owner]; if (im) ctx.drawImage(im, x - H * .5, y - H * .5, H, H); else { ctx.fillStyle = '#2a2a2e'; ctx.fillRect(x - H * .4, y - H * .4, H * .8, H * .8); } ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.strokeRect(x - H * .46, y - H * .46, H * .92, H * .92); });   // Iron Gate marker
  (S.eyes || []).forEach(e => { if (UI.hideTokens) return; const [x, y] = hexPx(e.pos); const col = UI.col[e.owner], rad = H * .5; ctx.save(); ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.3); ctx.fillStyle = '#10080c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke(); ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.ellipse(x, y, rad * .62, rad * .36, 0, 0, 6.3); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad * .22, 0, 6.3); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, rad * .1, 0, 6.3); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - rad * .72, y - rad * .72, H * .24, 0, 6.3); ctx.fill(); ctx.fillStyle = '#000'; ctx.font = '700 ' + H * .3 + 'px Barlow Condensed,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.slot, x - rad * .72, y - rad * .7); ctx.restore(); });
  // targets
  (UI.targets || []).forEach(g2 => { const gg = S.groups[g2]; if (!gg) return; const [x, y] = hexPx(gg.pos); ctx.beginPath(); ctx.arc(x, y, H * .98 + 2 * Math.sin(t / 150), 0, 6.3); ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]); });
  // blood eye marker on event fx
  (UI.flash || []).forEach(f => { const age = (performance.now() - f.t0) / f.dur; if (age > 1) return; const [x, y] = hexPx(f.k); ctx.beginPath(); ctx.arc(x, y, H * (.6 + age * 1.2), 0, 6.3); ctx.strokeStyle = f.c; ctx.globalAlpha = 1 - age; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1; });
  UI.flash = (UI.flash || []).filter(f => performance.now() - f.t0 < f.dur);
  ctx.restore();
};
UI.flashAt = (k, c) => { (UI.flash = UI.flash || []).push({ k, c: c || '#ffd9a0', t0: performance.now(), dur: 900 }); };

/* ---------- loop / resize / input ---------- */
UI.initCanvas = function () {
  const cv = UI.cv = $('#cv'); UI.ctx2 = cv.getContext('2d'); UI.dpr = Math.min(2, root.devicePixelRatio || 1);
  const rs = () => { const r = cv.parentElement.getBoundingClientRect(); cv.width = Math.max(10, r.width * UI.dpr); cv.height = Math.max(10, r.height * UI.dpr); UI.dirty = true; if (UI.needFit && UI.S) { UI.fit(); UI.needFit = false; } };
  UI.resize = rs; root.addEventListener('resize', rs); new ResizeObserver(rs).observe(cv.parentElement); rs();
  const ptr = new Map(); let last = null, moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (ptr.size === 2) { const a = [...ptr.values()]; pinch = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); } });
  cv.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; const p = ptr.get(e.pointerId); const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 1) { moved += Math.abs(dx) + Math.abs(dy); UI.cam.x -= dx / UI.cam.z; UI.cam.y -= dy / UI.cam.z; UI.dirty = true; }
    else if (ptr.size === 2) { const a = [...ptr.values()]; const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) { UI.cam.z = Math.max(.25, Math.min(3.5, UI.cam.z * d / pinch)); } pinch = d; moved += 10; UI.dirty = true; }
  });
  const up = e => { const was = ptr.has(e.pointerId); const sz = ptr.size; ptr.delete(e.pointerId); if (!was) return; if (sz === 1 && moved < 8) { const r = cv.getBoundingClientRect(); UI.tap(UI.hexAt(e.clientX - r.left, e.clientY - r.top), e); } if (ptr.size < 2) pinch = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const f = e.deltaY < 0 ? 1.12 : 1 / 1.12; UI.cam.z = Math.max(.25, Math.min(3.5, UI.cam.z * f)); UI.dirty = true; }, { passive: false });
  const loop = (ts) => { UI.pulse = ts; if (UI.dirty || UI.anim.length || UI.sel || UI.ghost || (UI.flash && UI.flash.length) || UI.showRival) { UI.draw(); UI.dirty = false; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
};

/* ---------- helpers for the human player ---------- */
UI.me = () => UI.S.pend ? UI.S.pend.who : UI.S.turn;
UI.isHumanTurn = () => { const S = UI.S; if (UI.cfg && UI.cfg.mode === 'net') return !S.over && UI.me() === UI.cfg.seat; return !S.over && !S.players[UI.me()].ai; };
UI.myGroups = () => CE.playerGroups(UI.S, UI.S.turn);
UI.selGroup = () => UI.sel ? UI.S.groups[UI.sel.gid] : null;

UI.select = function (gid, keep) {
  const S = UI.S; const g = S.groups[gid];
  if (!g || g.owner !== S.turn) { UI.sel = null; UI.reach = null; UI.targets = null; UI.ctx = null; UI.refresh(); return; }
  if (!keep) UI.sel = { gid, cards: [] }; else UI.sel.gid = gid;
  UI.computeSel(); UI.refresh();
};
UI.computeSel = function () {
  const S = UI.S, g = UI.selGroup(); UI.reach = null; UI.targets = null; UI.hl = null;
  if (!g || S.ph !== 'sq' || !UI.isHumanTurn() || S.pend) return;
  const cards = UI.sel.cards.length && UI.sel.cards.length < CE.creatures(S, g).length ? UI.sel.cards : null;
  if (!g.trapped && !(g.slot === 'N' && S.players[S.turn].t && S.players[S.turn].t.med)) { try { UI.reach = CE.reach(S, g, cards ? cards : g.cards); if (cards && !CE.freeSlots(S, g.owner).length) UI.reach = null; } catch (e) { UI.reach = null; } }
  const t = []; CE.adjHostiles(S, g).forEach(h => t.push(h.id)); UI.targets = t;
  if (g.canStep) UI.hl = g.canStep.map(k => ({ k, c: 'rgba(255,217,160,.3)', s: '#ffd9a0' }));
};

UI.tap = function (k, e) {
  if (UI.hideTokens) return;   // map shown without tokens: taps do nothing until they are shown again
  const S = UI.S; if (!S || S.over) return;
  if (!UI.isHumanTurn()) { UI.inspectHex(k); return; }
  // placement ghost
  if (S.pend && S.pend.t === 'place') { const i = S.pend.opts.findIndex(o => o.cells.includes(k)); if (i >= 0) { UI.ghostI = i; UI.updGhost(); } return; }
  if (S.pend) return;
  const ctx = UI.ctx;
  if (ctx && ctx.t === 'tele') { UI.ctx = null; const hit = (UI.hl || []).some(h => h.k === k); UI.hl = null; if (hit) UI.act({ a: 'ability', k }); else UI.refresh(); return; }
  if (ctx && ctx.t === 'inv') { const d = ctx.dests.find(x => (x.k === 'new' ? x.pos === k : S.groups[x.g] && S.groups[x.g].pos === k && (UI.forced == null || x.g === UI.forced))); if (d) { UI.act({ a: 'invoke', u: ctx.u, dest: d }); UI.ctx = null; UI.hl = null; return; } UI.ctx = null; UI.hl = null; UI.refresh(); return; }
  const here = CE.groupsAt(S, k);
  const fg = UI.forced != null ? here.find(g => g.id === UI.forced) : null;   // token chosen in the stack popup
  const mine = fg ? (fg.owner === S.turn ? fg : null) : here.find(g => g.owner === S.turn);
  const sg = UI.selGroup();
  if (S.ph === 'sq' || S.ph === 'adj') {
    if (sg && UI.reach && UI.reach.has(k) && S.ph === 'sq') {
      const partial = UI.sel.cards.length && UI.sel.cards.length < CE.creatures(S, sg).length;
      const a = { a: 'move', g: sg.id, to: k }; if (partial) { a.cards = UI.sel.cards.slice(); a.res = [0, 0, 0]; }
      const was = sg.pos; UI.act(a); return;
    }
    if (sg && sg.canStep && sg.canStep.includes(k)) { UI.act({ a: 'step', g: sg.id, to: k }); return; }
    if (mine && mine.id !== (sg && sg.id)) { UI.select(mine.id); return; }
    if (mine && sg && mine.id === sg.id) { UI.inspectGroup(mine); return; }
    const foe = fg ? (fg.owner !== S.turn ? fg : null) : here.find(g => g.owner !== S.turn);
    if (foe) { UI.targetPanel(foe, sg); return; }
    if (S.floor[k] && !sg) { UI.inspectHex(k); return; }
  }
  UI.sel = null; UI.reach = null; UI.targets = null; UI.hl = null; UI.refresh();
};

/* ---------- ghost for tile placement ---------- */
UI.updGhost = function () {
  const pd = UI.S.pend; if (!pd || pd.t !== 'place') { UI.ghost = null; return; }
  UI.ghostI = (UI.ghostI + pd.opts.length) % pd.opts.length; UI.ghost = pd.opts[UI.ghostI].cells; UI.dirty = true; UI.renderDock();
};
UI.startGhost = function () {
  const pd = UI.S.pend; let best = 0, bs = -1e9;
  pd.opts.forEach((o, i) => { const s = pd.events ? -dist(o.cells[0], pd.opts[0].cells[0]) * 0 : CE.scorePlacement(UI.S, pd.who, o, pd.mode); if (s > bs) { bs = s; best = i; } });
  UI.ghostI = best; UI.ghost = pd.opts[best].cells; const c = pd.opts[best].cells[0]; UI.centerOn(c); UI.dirty = true;
};
UI.refresh = function () { UI.dirty = true; UI.renderTop(); UI.renderDock(); UI.renderSide(); };

root.UI = UI;
})(window);
