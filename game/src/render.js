// LANTERNFALL render: a drowned harbour at dusk, drawn entirely in code — lantern glow,
// animated shallows, cloaked keepers and silt wraiths, and panels that teach with numbers:
// forecast DMG/HIT/CRIT/counter, initiative order, Tide Ledger, victory account.
import { W, H, TERRAIN, ABILITIES, CLASSES, ENEMIES, MAPS, TIDES, RELICS, FEATS } from './data.js';
import { G, tileAt, unitAt, heroes, foes, reachable, forecast, isWater, dist, dangerTiles } from './engine.js';
export const BX = 24, BY = 92, T = 62;
export const tileXY = (x, y) => [BX + x * T, BY + y * T];
const INK = '#e8eef7', DIM = '#9db2cc', BRASS = '#e8b34b', PANEL = 'rgba(13,22,38,.92)';
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h, title) {
  c.fillStyle = PANEL; rr(c, x, y, w, h, 12); c.fill();
  c.strokeStyle = 'rgba(232,179,75,.55)'; c.lineWidth = 1.5; rr(c, x, y, w, h, 12); c.stroke();
  if (title) { c.fillStyle = BRASS; c.font = 'bold 13px Georgia,serif'; c.textAlign = 'left'; c.fillText(title, x + 14, y + 22); }
}
function txt(c, s, x, y, size = 14, col = INK, align = 'left', bold = false) {
  c.fillStyle = col; c.font = `${bold ? 'bold ' : ''}${size}px system-ui,sans-serif`; c.textAlign = align; c.fillText(s, x, y);
}
export function button(c, x, y, w, h, label, action, opts = {}) {
  G.buttons.push({ x, y, w, h, action, disabled: opts.disabled });
  c.fillStyle = opts.disabled ? 'rgba(60,72,92,.7)' : opts.active ? '#8a6420' : 'rgba(32,48,74,.95)';
  rr(c, x, y, w, h, 9); c.fill();
  c.strokeStyle = opts.active ? BRASS : 'rgba(157,178,204,.5)'; c.lineWidth = opts.active ? 2 : 1; rr(c, x, y, w, h, 9); c.stroke();
  txt(c, label, x + w / 2, y + h / 2 + 5, opts.size || 14, opts.disabled ? DIM : INK, 'center', true);
}
function backdrop(c) {
  const g = c.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#0a1626'); g.addColorStop(.55, '#10273f'); g.addColorStop(1, '#081220');
  c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % 1280, y = (i * 97) % 300;
    c.fillStyle = `rgba(232,238,247,${.25 + (i % 5) * .12})`; c.fillRect(x, y, 2, 2);
  }
  c.fillStyle = '#f4e3b2'; c.beginPath(); c.arc(1190, 52, 26, 0, 7); c.fill();
  c.fillStyle = '#0a1626'; c.beginPath(); c.arc(1202, 44, 22, 0, 7); c.fill();
  for (let i = 0; i < 26; i++) {
    const y = 668 + (i % 3) * 16, x = ((i * 211 + G.time * 14) % 1340) - 30;
    c.strokeStyle = 'rgba(91,184,214,.35)'; c.lineWidth = 2; c.beginPath();
    c.moveTo(x, y); c.quadraticCurveTo(x + 22, y - 6, x + 44, y); c.stroke();
  }
}
function drawTile(c, x, y) {
  const [px, py] = tileXY(x, y), t = TERRAIN[tileAt(x, y)], water = isWater(x, y);
  c.fillStyle = water ? '#16456e' : t.col; rr(c, px + 1, py + 1, T - 2, T - 2, 7); c.fill();
  c.fillStyle = water ? '#1f6395' : t.top; rr(c, px + 1, py + 1, T - 2, T - 12, 7); c.fill();
  c.strokeStyle = 'rgba(8,18,32,.55)'; c.lineWidth = 1; rr(c, px + 1, py + 1, T - 2, T - 2, 7); c.stroke();
  const ch = tileAt(x, y), cx = px + T / 2, cy = py + T / 2;
  if (water) {
    c.strokeStyle = 'rgba(168,224,232,.65)'; c.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 18 + i * 22 + Math.sin(G.time * 2 + x + y) * 2;
      c.beginPath(); c.moveTo(px + 10, wy); c.quadraticCurveTo(cx, wy - 6, px + T - 10, wy); c.stroke();
    }
  }
  if (ch === '#') { c.fillStyle = '#2c3648'; c.beginPath(); c.moveTo(px + 8, py + T - 8); c.lineTo(cx - 6, py + 12); c.lineTo(cx + 14, py + 22); c.lineTo(px + T - 8, py + T - 8); c.closePath(); c.fill();
    c.fillStyle = '#46536c'; c.beginPath(); c.moveTo(cx - 6, py + 12); c.lineTo(cx + 14, py + 22); c.lineTo(cx, py + T - 14); c.closePath(); c.fill(); }
  if (ch === '^') { c.strokeStyle = 'rgba(232,179,75,.8)'; c.lineWidth = 2; c.strokeRect(px + 9, py + 9, T - 18, T - 18); txt(c, '▲', cx, py + 20, 13, BRASS, 'center'); }
  if (ch === 'k') { c.strokeStyle = '#3fae7c'; c.lineWidth = 3; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(cx + i * 13, py + T - 8); c.quadraticCurveTo(cx + i * 13 + 7, cy, cx + i * 13 - 4, py + 12); c.stroke(); } }
  if (ch === 'o' || G.oilTiles.has(x + ',' + y)) { c.fillStyle = 'rgba(232,150,40,.5)'; c.beginPath(); c.ellipse(cx, cy + 8, 20, 10, 0, 0, 7); c.fill(); txt(c, 'oil', cx, cy + 12, 11, '#ffd76b', 'center', true); }
  if (ch === 'c') { c.fillStyle = '#8a6c44'; c.fillRect(px + 10, py + 18, T - 20, T - 28); c.strokeStyle = '#5a4630'; c.lineWidth = 3; c.strokeRect(px + 10, py + 18, T - 20, T - 28);
    c.beginPath(); c.moveTo(px + 10, py + 18); c.lineTo(px + T - 10, py + T - 10); c.moveTo(px + T - 10, py + 18); c.lineTo(px + 10, py + T - 10); c.stroke(); txt(c, 'cover 25', cx, py + 14, 10, DIM, 'center'); }
  if (ch === 'B') { c.fillStyle = '#a8893c'; c.beginPath(); c.arc(cx, cy - 4, 17, Math.PI, 0); c.fill(); c.fillRect(cx - 17, cy - 4, 34, 14);
    c.fillStyle = '#e8b34b'; c.beginPath(); c.arc(cx, cy + 14, 5, 0, 7); c.fill(); txt(c, 'TIDEBELL', cx, py + T - 4, 10, BRASS, 'center', true); }
  if (ch === 'L') {
    const glow = c.createRadialGradient(cx, cy - 8, 2, cx, cy - 8, 74);
    glow.addColorStop(0, 'rgba(255,209,102,.55)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    c.fillStyle = glow; c.fillRect(cx - 74, cy - 82, 148, 148);
    c.strokeStyle = '#1c2739'; c.lineWidth = 5; c.beginPath(); c.moveTo(cx, py + T - 6); c.lineTo(cx, cy - 12); c.stroke();
    c.fillStyle = '#ffd166'; rr(c, cx - 9, cy - 26, 18, 22, 4); c.fill(); c.strokeStyle = BRASS; c.lineWidth = 2; rr(c, cx - 9, cy - 26, 18, 22, 4); c.stroke();
  }
}
function drawUnit(c, u) {
  const [px, py] = tileXY(u.x, u.y), cx = px + T / 2, bob = Math.sin(G.time * 3 + u.x * 2 + u.y) * 1.6;
  const cy = py + T / 2 + 8 + bob, hero = u.side === 'hero';
  c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(cx, py + T - 7, 19, 6, 0, 0, 7); c.fill();
  if (G.sel === u) { c.strokeStyle = BRASS; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, py + T - 7, 24, 9, 0, 0, 7); c.stroke(); }
  if (hero) {
    const glow = c.createRadialGradient(cx, cy - 12, 2, cx, cy - 12, 46);
    glow.addColorStop(0, 'rgba(255,209,102,.4)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
    c.fillStyle = glow; c.fillRect(cx - 46, cy - 58, 92, 92);
  }
  c.fillStyle = u.col; c.beginPath();
  c.moveTo(cx - 15, cy + 20); c.quadraticCurveTo(cx - 17, cy - 12, cx - 7, cy - 18);
  c.lineTo(cx + 7, cy - 18); c.quadraticCurveTo(cx + 17, cy - 12, cx + 15, cy + 20); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(cx - 7, cy - 18); c.lineTo(cx, cy + 20); c.lineTo(cx - 15, cy + 20); c.quadraticCurveTo(cx - 17, cy - 12, cx - 7, cy - 18); c.fill();
  c.fillStyle = hero ? '#f2c9a0' : '#aebfd6'; c.beginPath(); c.arc(cx, cy - 24, 10, 0, 7); c.fill();
  if (!hero) { c.fillStyle = '#7fe8ff'; c.beginPath(); c.arc(cx - 4, cy - 24, 2.2, 0, 7); c.arc(cx + 4, cy - 24, 2.2, 0, 7); c.fill();
    c.strokeStyle = u.col; c.lineWidth = 4; c.beginPath(); c.moveTo(cx - 14, cy + 6); c.quadraticCurveTo(cx - 24, cy + 16, cx - 18, cy + 24);
    c.moveTo(cx + 14, cy + 6); c.quadraticCurveTo(cx + 24, cy + 16, cx + 18, cy + 24); c.stroke(); }
  const hat = u.def.hat;
  c.fillStyle = hero ? BRASS : '#141c2c';
  if (hat === 'bell') { c.beginPath(); c.arc(cx, cy - 30, 10, Math.PI, 0); c.fill(); c.fillRect(cx - 11, cy - 31, 22, 4); }
  else if (hat === 'hood') { c.beginPath(); c.moveTo(cx - 12, cy - 20); c.quadraticCurveTo(cx, cy - 44, cx + 12, cy - 20); c.quadraticCurveTo(cx, cy - 28, cx - 12, cy - 20); c.fill(); }
  else if (hat === 'brim') { c.fillRect(cx - 15, cy - 33, 30, 4); c.fillRect(cx - 8, cy - 42, 16, 10); }
  else if (hat === 'mitre') { c.beginPath(); c.moveTo(cx - 9, cy - 30); c.lineTo(cx, cy - 48); c.lineTo(cx + 9, cy - 30); c.closePath(); c.fill(); }
  else if (hat === 'wave') { c.beginPath(); c.arc(cx, cy - 32, 11, Math.PI * .9, Math.PI * 2.1); c.lineTo(cx + 12, cy - 26); c.quadraticCurveTo(cx, cy - 34, cx - 12, cy - 26); c.fill(); }
  else { c.fillRect(cx - 11, cy - 36, 22, 7); c.fillRect(cx + (u.face > 0 ? 4 : -16), cy - 31, 12, 3); }
  const icons = { soaked: '💧', lit: '✦', burn: '🔥', root: '▦', slow: '❄', stun: '🔔', smoke: '☁', overwatch: '⛨' };
  const sts = Object.keys(u.status).filter(k => icons[k]);
  sts.forEach((k, i) => txt(c, icons[k], px + 11 + i * 15, py + 15, 12, '#fff', 'center'));
  if (!hero && u.intent) txt(c, u.intent.icon, px + T - 11, py + 16, 14, '#ff8a7a', 'center', true);
  c.fillStyle = 'rgba(8,18,32,.85)'; rr(c, px + 6, py + T - 13, T - 12, 8, 4); c.fill();
  c.fillStyle = hero ? '#7fe89a' : '#ff8a7a'; rr(c, px + 7, py + T - 12, (T - 14) * Math.max(0, u.hp / u.maxhp), 6, 3); c.fill();
  txt(c, `${u.hp}`, cx, py + T - 15, 10, '#fff', 'center', true);
  if (hero) for (let i = 0; i < u.ap; i++) { c.fillStyle = BRASS; c.beginPath(); c.arc(px + T - 10 - i * 11, py + T - 20, 4, 0, 7); c.fill(); }
}
function topBar(c) {
  panel(c, 16, 12, 1248, 68);
  txt(c, '🔔 LANTERNFALL TACTICS', 32, 42, 24, BRASS, 'left', true);
  txt(c, G.map ? `${G.map.name} · ${G.map.obj.toUpperCase()} · par ${G.map.par}` : 'the drowned bell keeps the turns', 32, 66, 13, DIM);
  const tide = TIDES[G.tide];
  txt(c, `ROUND ${G.round} · TIDEBELL ${tide.name} ${'●'.repeat(G.tide + 1)}${'○'.repeat(3 - G.tide)}`, 850, 40, 17, INK, 'center', true);
  txt(c, tide.desc, 850, 64, 11.5, DIM, 'center');
  txt(c, `☀ heroes ${heroes().length}   ☠ foes ${foes().length}   KO ${G.stats ? G.stats.kos : 0}`, 1248, 42, 16, INK, 'right', true);
  txt(c, '10 classes · 30 abilities · 12 contracts', 1248, 66, 12.5, DIM, 'right');
  const order = [...G.units].filter(u => u.hp > 0).sort((a, b) => b.spd - a.spd);
  txt(c, 'TURN ORDER (speed)', 372, 34, 11, DIM, 'left', true);
  order.slice(0, 11).forEach((u, i) => {
    const x = 372 + i * 27;
    c.fillStyle = u.col; c.beginPath(); c.arc(x + 11, 56, 10, 0, 7); c.fill();
    c.strokeStyle = u.side === 'hero' ? BRASS : '#ff8a7a'; c.lineWidth = 2; c.beginPath(); c.arc(x + 11, 56, 10, 0, 7); c.stroke();
    txt(c, u.name[0], x + 11, 60, 10, '#0a1626', 'center', true);
  });
}
function battle(c) {
  topBar(c);
  const reach = G.sel && G.sel.ap > 0 && G.action === 'move' && !G.sel.status.root ? reachable(G.sel) : null;
  const danger = G.danger ? dangerTiles() : null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) drawTile(c, x, y);
  for (const b of G.beacons) { const [px, py] = tileXY(b.x, b.y); txt(c, '♜', px + T / 2, py + T / 2 + 8, 30, BRASS, 'center', true); }
  if (danger) for (const k of danger) { const [x, y] = k.split(',').map(Number); const [px, py] = tileXY(x, y);
    c.fillStyle = 'rgba(255,90,70,.20)'; rr(c, px + 2, py + 2, T - 4, T - 4, 7); c.fill(); }
  if (reach) for (const v of reach.values()) { const [px, py] = tileXY(v.x, v.y);
    c.fillStyle = 'rgba(91,184,214,.34)'; rr(c, px + 3, py + 3, T - 6, T - 6, 8); c.fill();
    c.strokeStyle = 'rgba(168,224,232,.8)'; c.lineWidth = 1.5; rr(c, px + 3, py + 3, T - 6, T - 6, 8); c.stroke();
    c.fillStyle='rgba(8,18,32,.85)'; c.beginPath(); c.arc(px+T-12,py+T-12,10,0,7); c.fill(); txt(c, String(v.cost), px + T - 12, py + T - 7, 14, '#dff4ff', 'center', true); }
  if (G.sel && (G.action === 'attack' || G.ability)) {
    const ab = G.ability ? ABILITIES[G.ability] : null;
    const range = ab ? ab.range : G.sel.range;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
      if (Math.abs(x - G.sel.x) + Math.abs(y - G.sel.y) <= range && (x !== G.sel.x || y !== G.sel.y)) {
        const [px, py] = tileXY(x, y);
        c.fillStyle = ab && (ab.kind === 'heal' || ab.kind === 'shield' || ab.kind === 'buff') ? 'rgba(127,232,154,.42)' : 'rgba(255,110,70,.45)';
        rr(c, px + 3, py + 3, T - 6, T - 6, 8); c.fill();
        c.strokeStyle = 'rgba(255,180,120,.9)'; c.lineWidth = 1.5; rr(c, px + 3, py + 3, T - 6, T - 6, 8); c.stroke();
      }
    if (G.ability === 'chain' && G.hover && unitAt(G.hover.x, G.hover.y)) {
      const t0 = unitAt(G.hover.x, G.hover.y);
      for (const f of foes().filter(f => f !== t0 && (f.status.soaked || isWater(f.x, f.y)) && Math.abs(f.x - t0.x) + Math.abs(f.y - t0.y) <= 3)) {
        const [x1, y1] = tileXY(t0.x, t0.y), [x2, y2] = tileXY(f.x, f.y);
        c.strokeStyle = '#ffe14b'; c.lineWidth = 3; c.setLineDash([6, 4]); c.beginPath();
        c.moveTo(x1 + T/2, y1 + T/2); c.lineTo((x1+x2)/2 + T/2 + 12, (y1+y2)/2 + T/2 - 14); c.lineTo(x2 + T/2, y2 + T/2); c.stroke(); c.setLineDash([]);
      }
    }
  }
  if (G.hover) { const [px, py] = tileXY(G.hover.x, G.hover.y); c.strokeStyle = '#fff'; c.lineWidth = 2.5; rr(c, px + 2, py + 2, T - 4, T - 4, 8); c.stroke(); }
  for (const u of [...G.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y)) drawUnit(c, u);
  for (const f of G.fx) {
    if (f.chain) { const [x1, y1] = tileXY(f.x, f.y), [x2, y2] = tileXY(f.x2, f.y2);
      c.strokeStyle = f.col; c.lineWidth = 3; c.beginPath(); c.moveTo(x1 + T/2, y1 + T/2);
      c.lineTo((x1 + x2) / 2 + T/2 + 14, (y1 + y2) / 2 + T/2 - 16); c.lineTo(x2 + T/2, y2 + T/2); c.stroke(); }
    else { const [px, py] = tileXY(f.x, f.y); c.fillStyle = f.col; c.globalAlpha = Math.max(0, 1 - f.t);
      c.beginPath(); c.arc(px + T/2 + f.vx * f.t * 34, py + T/2 + f.vy * f.t * 34 + f.t * f.t * 46, f.r, 0, 7); c.fill(); c.globalAlpha = 1; }
  }
  for (const f of G.floats) { const [px, py] = tileXY(f.x, f.y);
    c.globalAlpha = Math.max(0, 1 - f.t / 1.4); txt(c, f.text, px + T/2, py + 6 - f.t * 30, 17, f.col, 'center', true); c.globalAlpha = 1; }
  sidePanel(c);
  if (G.over) ledger(c);
}
function sidePanel(c) {
  const x = 784, w = 472;
  panel(c, x, 92, w, 558, 'TIDE LEDGER');
  const s = G.stats;
  txt(c, `shots ${s.shots} · hits ${s.hits} (${s.shots ? Math.round(s.hits / s.shots * 100) : 0}%) · dmg ${s.dmg} · taken ${s.taken} · best chain ${s.chains}`, x + 16, 128, 13.5, DIM);
  const u = G.sel || (G.hover && unitAt(G.hover.x, G.hover.y));
  if (u) {
    c.fillStyle = u.col; c.beginPath(); c.arc(x + 34, 162, 20, 0, 7); c.fill();
    txt(c, u.name[0], x + 34, 169, 18, '#0a1626', 'center', true);
    txt(c, `${u.name} — ${u.role}`, x + 64, 156, 19, INK, 'left', true);
    txt(c, u.def.line || (u.intent ? `intent ${u.intent.icon} → ${u.intent.target}` : ''), x + 64, 178, 12.5, DIM);
    txt(c, `HP ${u.hp}/${u.maxhp}${u.shield ? ' 🛡' + u.shield : ''}   AP ${u.ap}   MOVE ${u.move}   RANGE ${u.range}   DMG ${u.dmg}   HIT ${u.hit}%   SPD ${u.spd}`, x + 16, 204, 14.5, INK, 'left', true);
    const terr = TERRAIN[tileAt(u.x, u.y)];
    txt(c, `on ${terr.name}${isWater(u.x, u.y) ? ' (water: chain jumps here)' : ''}${terr.cover ? ` · cover ${terr.cover}` : ''}${terr.high ? ' · high ground +2 dmg' : ''}   status: ${Object.keys(u.status).join(', ') || 'none'}`, x + 16, 226, 12.5, DIM);
  } else txt(c, 'Click a lantern-keeper. Blue tiles = move (number = terrain cost).', x + 16, 168, 14, DIM);
  const hov = G.hover && unitAt(G.hover.x, G.hover.y);
  if (G.sel && hov && hov.side === 'foe' && dist(G.sel, hov) <= Math.max(G.sel.range, G.ability ? ABILITIES[G.ability].range : 0)) {
    const ab = G.ability ? ABILITIES[G.ability] : null;
    const f = forecast(G.sel, hov, ab && ab.power ? ab.power : null);
    panel(c, x + 14, 240, w - 28, 74, 'FORECAST — before you commit');
    txt(c, `${G.sel.name} → ${hov.name}: DMG ${f.dmg} · HIT ${f.hit}% · CRIT ${f.crit}%`, x + 28, 286, 16, '#ffd76b', 'left', true);
    txt(c, `counter ${f.counter || 'none'} · cover ${f.cover}${hov.status.lit ? ' · LIT +25 hit' : ''}${isWater(hov.x, hov.y) ? ' · in water: chain bait' : ''} · foe HP ${hov.hp}/${hov.maxhp}`, x + 28, 306, 12.5, DIM);
  }
  let by = 330;
  if (G.sel && G.sel.side === 'hero' && !G.over) {
    button(c, x + 14, by, 140, 40, '➤ Move [1]', 'act-move', { active: G.action === 'move' });
    button(c, x + 162, by, 140, 40, `⚔ Attack [2]`, 'act-attack', { active: G.action === 'attack', disabled: G.sel.ap < 1 });
    button(c, x + 310, by, 148, 40, '⏭ Wait [W]', 'wait');
    by += 50;
    (G.sel.def.ab || []).forEach((abId, i) => {
      const ab = ABILITIES[abId], cd = G.sel.cds[abId] || 0;
      button(c, x + 14 + i * 150, by, 142, 46, `${ab.icon} ${ab.name}${cd ? ' (' + cd + ')' : ''}`, 'ab-' + abId,
        { active: G.ability === abId, disabled: cd > 0 || G.sel.ap < 1, size: 12.5 });
    });
    by += 56;
    const ab = G.ability ? ABILITIES[G.ability] : null;
    txt(c, ab ? `${ab.icon} ${ab.name}: ${ab.desc} (range ${ab.range}, cd ${ab.cd})` : 'Pick an ability, then a highlighted tile. Esc cancels.', x + 16, by + 6, 12.5, DIM);
    by += 24;
  }
  panel(c, x + 14, 462, w - 28, 82, 'OBJECTIVE & TIDE');
  txt(c, `${G.map.obj.toUpperCase()}: ${G.map.note}`, x + 28, 500, 13.5, INK, 'left', true);
  txt(c, 'EBB dry → FLOOD creeps → HIGH drowns low tiles → SLACK lit +10', x + 28, 522, 11.5, DIM);
  txt(c, '💧 Soaked = chain bait · ✦ Lit +25 hit · crates cover 25 · high +2 dmg', x + 28, 540, 11.5, DIM);
  button(c, x + 14, 556, 216, 46, '🔔 END TURN [Space]', 'end', { size: 15 });
  button(c, x + 242, 556, 104, 46, G.danger ? '☠ Danger ON' : '☠ Danger [D]', 'danger', { active: G.danger, size: 13 });
  button(c, x + 354, 556, 104, 46, '☰ Contracts', 'campaign', { size: 13 });
  txt(c, 'LOG', x + 16, 622, 11, DIM, 'left', true);
  G.log.slice(0, 1).forEach(l => txt(c, l.slice(0, 66), x + 52, 622, 12, INK));
  G.log.slice(1, 2).forEach(l => txt(c, l.slice(0, 70), x + 16, 642, 11.5, DIM));
}
function ledger(c) {
  c.fillStyle = 'rgba(4,10,20,.72)'; c.fillRect(0, 0, 1280, 720);
  panel(c, 330, 120, 620, 480, G.over === 'victory' ? '☀ VICTORY — THE LEDGER CLOSES' : '☠ DEFEAT — THE LANTERNS GO OUT');
  const s = G.stats, acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
  const rows = [
    ['Contract', G.map.name], ['Rounds', `${G.round} (par ${G.map.par}) ${G.round <= G.map.par ? '★ UNDER PAR' : ''}`],
    ['Heroes standing', `${heroes().length} / 6`], ['Foes felled', `${s.kos}`],
    ['Accuracy', `${s.hits}/${s.shots} = ${acc}%`], ['Damage dealt / taken', `${s.dmg} / ${s.taken}`],
    ['Best Tidechain', `${s.chains} foes`], ['Foes burned', `${s.burned}`],
    ['Tide at the end', TIDES[G.tide].name],
    ['Relic earned', RELICS[G.mapIdx % RELICS.length]],
    ['Feat', G.over === 'victory' ? FEATS[Math.min(FEATS.length - 1, G.mapIdx + (acc >= 90 ? 7 : 0))] : '—'],
  ];
  rows.forEach((r, i) => { txt(c, r[0], 380, 196 + i * 30, 15, DIM); txt(c, String(r[1]), 900, 196 + i * 30, 15, INK, 'right', true); });
  if (G.over === 'victory' && G.mapIdx < MAPS.length - 1) button(c, 380, 536, 240, 48, '➤ Next contract', 'next');
  button(c, 660, 536, 240, 48, G.over === 'victory' ? '☰ Contracts' : '↻ Retry contract', G.over === 'victory' ? 'campaign' : 'retry');
}
function title(c) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { /* harbour behind title */ }
  panel(c, 190, 70, 900, 580);
  txt(c, '🔔', 640, 168, 54, BRASS, 'center');
  txt(c, 'LANTERNFALL', 640, 232, 64, BRASS, 'center', true);
  txt(c, 'T A C T I C S', 640, 272, 26, INK, 'center', true);
  txt(c, 'The drowned bell keeps the turns. Every round the Tidebell tolls —', 640, 312, 16, DIM, 'center');
  txt(c, 'EBB → FLOOD → HIGH → SLACK — and the harbour floods under your feet.', 640, 336, 16, DIM, 'center');
  txt(c, 'Water carries lightning. Lantern light burns wraiths. Oil remembers fire.', 640, 362, 16, '#ffd76b', 'center', true);
  txt(c, '10 hero classes · 30 named abilities · 9 foe kinds + THE SUNKEN BELL', 640, 402, 15, INK, 'center', true);
  txt(c, '12 contracts (rout / seize / survive / escort / boss) + free skirmish + training yard', 640, 428, 15, INK, 'center');
  txt(c, '8 terrains · forecast DMG/HIT/CRIT/counter · enemy intent · danger zone · relics & feats', 640, 454, 15, DIM, 'center');
  button(c, 440, 486, 400, 56, '⚑  CAMPAIGN — 12 CONTRACTS', 'campaign', { size: 17 });
  button(c, 440, 554, 190, 48, '≋ Free Skirmish', 'skirmish');
  button(c, 650, 554, 190, 48, '✦ Training Yard', 'training');
  txt(c, 'mouse + keyboard · Space end turn · D danger · M mute · fully offline', 640, 632, 13, DIM, 'center');
}
function campaign(c) {
  panel(c, 40, 36, 1200, 648, '⚑ BELLHARBOUR CONTRACTS — pick your tide');
  MAPS.forEach((m, i) => {
    const x = 64 + (i % 4) * 292, y = 84 + Math.floor(i / 4) * 128, locked = i >= G.unlocked;
    c.fillStyle = locked ? 'rgba(40,52,72,.8)' : 'rgba(32,48,74,.95)'; rr(c, x, y, 276, 114, 12); c.fill();
    c.strokeStyle = G.wins[i] ? '#7fe89a' : 'rgba(232,179,75,.5)'; c.lineWidth = G.wins[i] ? 2.5 : 1.2; rr(c, x, y, 276, 114, 12); c.stroke();
    txt(c, locked ? '🔒 ' + m.name : m.name, x + 14, y + 28, 16, locked ? DIM : INK, 'left', true);
    txt(c, `${m.obj.toUpperCase()} · ${m.foes.length} foes · par ${m.par}${G.wins[i] ? ' · won in ' + G.wins[i] + ' ★' : ''}`, x + 14, y + 52, 13, BRASS);
    txt(c, m.note, x + 14, y + 76, 12.5, DIM);
    if (!locked) button(c, x + 14, y + 84, 120, 24, '➤ Deploy', 'map-' + i, { size: 12.5 });
  });
  txt(c, 'ROSTER — 10 keepers, 3 abilities each (30 named abilities)', 64, 492, 14, BRASS, 'left', true);
  CLASSES.forEach((cl, i) => {
    const x = 64 + (i % 5) * 232, y = 506 + Math.floor(i / 5) * 74;
    c.fillStyle = cl.col; c.beginPath(); c.arc(x + 18, y + 18, 16, 0, 7); c.fill();
    txt(c, cl.name[0], x + 18, y + 24, 14, '#0a1626', 'center', true);
    txt(c, `${cl.name} · ${cl.role}`, x + 42, y + 14, 13.5, INK, 'left', true);
    txt(c, cl.ab.slice(0, 2).map(a => ABILITIES[a].icon + ' ' + ABILITIES[a].name).join(' · '), x + 42, y + 34, 10.5, DIM);
    txt(c, `${ABILITIES[cl.ab[2]].icon} ${ABILITIES[cl.ab[2]].name} · HP ${cl.hp} MV ${cl.move} RNG ${cl.range} DMG ${cl.dmg}`, x + 42, y + 52, 10.5, DIM);
  });
  button(c, 1020, 620, 196, 44, '≋ Free Skirmish', 'skirmish');
}
export function draw(c) {
  G.buttons = [];
  c.save();
  if (G.shake > 0) c.translate((Math.sin(G.time * 70) * 7) * G.shake, (Math.cos(G.time * 63) * 5) * G.shake);
  backdrop(c);
  if (G.screen === 'title') title(c);
  else if (G.screen === 'campaign') campaign(c);
  else battle(c);
  c.restore();
}
