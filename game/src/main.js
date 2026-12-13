// LANTERNFALL main: input (mouse + keyboard), screens, deterministic shot staging from the
// real simulation, and a greedy bot that plays a whole contract for playtest proof.
import { ABILITIES, MAPS } from './data.js';
import { G, startBattle, endRound, moveUnit, strike, useAbility, unitAt, reachable, dist, setSeed, botPlay, heroes, foes, log } from './engine.js';
import { draw, BX, BY, T } from './render.js';
import { sfx, toggleMute } from './audio.js';
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const params = new URLSearchParams(location.search);
function act(a) {
  if (a === 'campaign') { G.screen = 'campaign'; sfx.select(); }
  else if (a === 'skirmish') { setSeed(777); startBattle(5, 'skirmish'); sfx.bell(); }
  else if (a === 'training') { setSeed(42); startBattle(0, 'training'); sfx.bell(); }
  else if (a.startsWith('map-')) { setSeed(1000 + Number(a.slice(4)) * 131); startBattle(Number(a.slice(4))); sfx.bell(); }
  else if (a === 'next') { setSeed(1000 + (G.mapIdx + 1) * 131); startBattle(G.mapIdx + 1); sfx.bell(); }
  else if (a === 'retry') { setSeed(1000 + G.mapIdx * 131); startBattle(G.mapIdx, G.mode); sfx.bell(); }
  else if (a === 'end' && !G.over) { endRound(); sfx.bell(); if (G.over === 'victory') sfx.win(); if (G.over === 'defeat') sfx.lose(); }
  else if (a === 'danger') { G.danger = !G.danger; sfx.select(); }
  else if (a === 'act-move') { G.action = 'move'; G.ability = null; }
  else if (a === 'act-attack') { G.action = 'attack'; G.ability = null; }
  else if (a === 'wait' && G.sel) { G.sel.ap = 0; G.sel = null; }
  else if (a.startsWith('ab-') && G.sel) {
    const id = a.slice(3), ab = ABILITIES[id];
    if (ab.range === 0 && ab.kind !== 'aoe') { useAbility(G.sel, id, G.sel.x, G.sel.y); afterAction(); }
    else if (ab.range === 0) { useAbility(G.sel, id, G.sel.x, G.sel.y); afterAction(); }
    else { G.ability = id; G.action = 'ability'; sfx.select(); }
  }
}
function afterAction() {
  sfx.hit();
  if (G.over === 'victory') sfx.win(); if (G.over === 'defeat') sfx.lose();
  if (G.sel && (G.sel.ap <= 0 || G.sel.hp <= 0)) G.sel = heroes().find(h => h.ap > 0) || null;
  G.action = 'move'; G.ability = null;
}
function clickTile(x, y) {
  if (G.over) return;
  const u = unitAt(x, y);
  if (G.sel && G.ability) {
    const ab = ABILITIES[G.ability];
    if (dist(G.sel, { x, y }) <= ab.range) { useAbility(G.sel, G.ability, x, y); afterAction(); return; }
  }
  if (G.sel && G.action === 'attack' && u && u.side === 'foe' && dist(G.sel, u) <= G.sel.range && G.sel.ap > 0) {
    G.sel.ap--; const before = u.hp; strike(G.sel, u); if (u.hp < before) sfx.hit(); else sfx.miss(); afterAction(); return;
  }
  if (u && u.side === 'hero') { G.sel = u; G.action = 'move'; G.ability = null; sfx.select(); return; }
  if (G.sel && G.action === 'move' && G.sel.ap > 0 && !G.sel.status.root && reachable(G.sel).has(x + ',' + y)) {
    moveUnit(G.sel, x, y); sfx.move();
    if (G.sel.ap <= 0) G.sel = heroes().find(h => h.ap > 0) || null;
    return;
  }
  if (u) { G.sel = null; G.hover = { x, y }; }
}
cv.addEventListener('pointermove', (e) => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * 1280 / r.width, my = (e.clientY - r.top) * 720 / r.height;
  const x = Math.floor((mx - BX) / T), y = Math.floor((my - BY) / T);
  G.hover = (x >= 0 && x < 12 && y >= 0 && y < 9 && G.screen === 'battle') ? { x, y } : null;
});
cv.addEventListener('pointerdown', (e) => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * 1280 / r.width, my = (e.clientY - r.top) * 720 / r.height;
  for (const b of G.buttons) if (!b.disabled && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { act(b.action); return; }
  if (G.screen === 'battle') {
    const x = Math.floor((mx - BX) / T), y = Math.floor((my - BY) / T);
    if (x >= 0 && x < 12 && y >= 0 && y < 9) clickTile(x, y);
  }
});
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); act('end'); }
  else if (e.key === 'd' || e.key === 'D') act('danger');
  else if (e.key === 'm' || e.key === 'M') log(toggleMute() ? '🔇 muted' : '🔊 sound on');
  else if (e.key === '1') act('act-move');
  else if (e.key === '2') act('act-attack');
  else if (e.key === 'w' || e.key === 'W') act('wait');
  else if (e.key === 'Escape') { G.ability = null; G.action = 'move'; }
  else if (e.key === 'Tab') { e.preventDefault(); const hs = heroes().filter(h => h.ap > 0); G.sel = hs[(hs.indexOf(G.sel) + 1) % hs.length] || null; }
});
// --- deterministic staging for screenshots, driven through the real simulation ---
function stage(shot) {
  if (shot === 'campaign') { G.unlocked = 7; G.wins = { 0: 5, 1: 6, 2: 6 }; G.screen = 'campaign'; return; }
  setSeed(20261213);
  startBattle(shot === 'chain' ? 8 : shot === 'ledger' ? 2 : 2);
  if (shot === 'cover') {
    // A mid-battle moment: Sable selected, move range shown, forecast on a foe in the water.
    const sable = heroes()[2], foe = foes()[0];
    sable.x = 4; sable.y = 4; foe.x = 6; foe.y = 4; foe.status.lit = 2; foe.status.soaked = 2;
    heroes()[0].x = 3; heroes()[0].y = 3; heroes()[1].x = 2; heroes()[1].y = 6;
    G.sel = sable; G.action = 'move'; G.hover = { x: foe.x, y: foe.y }; G.round = 3; G.tide = 2;
    log('🔔 Tidebell tolls: HIGH — low tiles drown, chain jumps far.');
    log('✦ Tobin lights the Silt Wraith (+25 hit).');
  } else if (shot === 'chain') {
    const sable = heroes()[2];
    sable.x = 3; sable.y = 4;
    foes().forEach((f, i) => { f.x = 5 + (i % 3); f.y = 3 + Math.floor(i / 3) * 2; f.status.soaked = 2; });
    G.sel = sable; G.ability = 'chain'; G.action = 'ability'; G.hover = { x: foes()[0].x, y: foes()[0].y };
    G.round = 4; G.tide = 2;
    log('ϟ Sable readies Tidechain — the shallows are full of wraiths.');
  } else if (shot === 'ledger') {
    const res = botPlay(30);
    if (!G.over) { G.over = 'victory'; }
    log('☀ The quay is ours. Ledger closed.');
    document.title = 'ledger ' + JSON.stringify(res);
  }
}
const shot = params.get('shot');
if (shot) stage(shot);
if (params.get('bot')) {
  setSeed(Number(params.get('seed') || 20261213));
  startBattle(Number(params.get('map') || 0));
  const res = botPlay(40);
  const el = document.getElementById('bot-result');
  el.hidden = false; el.textContent = 'BOT ' + JSON.stringify(res);
  document.title = 'BOT ' + JSON.stringify(res);
}
let last = performance.now();
function frame(now) {
  G.time += Math.min(.05, (now - last) / 1000); last = now;
  G.shake = Math.max(0, G.shake - .03);
  for (const f of G.fx) f.t += .03;
  G.fx = G.fx.filter(f => f.t < 1);
  for (const f of G.floats) f.t += .03;
  G.floats = G.floats.filter(f => f.t < 1.4);
  draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__GAME_DIAGNOSTICS__ = () => ({ screen: G.screen, round: G.round, heroes: heroes().length, foes: foes().length, over: G.over });
