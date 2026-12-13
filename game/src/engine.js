// LANTERNFALL engine: Tidebell turns, BFS movement over terrain costs, combat forecasts,
// status (Soaked/Lit/Burn/Root/Slow/Stun), chain lightning through water, enemy intent AI.
import { W, H, TERRAIN, ABILITIES, CLASSES, ENEMIES, MAPS, TIDES } from './data.js';
let seed = 20261213;
export const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
export const setSeed = (s) => { seed = s >>> 0; };
export const G = {
  screen: 'title', mapIdx: 0, mode: 'campaign', units: [], grid: [], round: 1, tide: 0,
  sel: null, hover: null, action: 'move', ability: null, log: [], fx: [], floats: [],
  stats: null, over: null, danger: false, unlocked: 1, wins: {}, beacons: [], oilTiles: new Set(),
  shake: 0, time: 0, msg: '', forecastFor: null,
};
const key = (x, y) => x + ',' + y;
export const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const tileAt = (x, y) => G.grid[y][x];
export const unitAt = (x, y) => G.units.find(u => u.hp > 0 && u.x === x && u.y === y);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const heroes = () => G.units.filter(u => u.side === 'hero' && u.hp > 0);
export const foes = () => G.units.filter(u => u.side === 'foe' && u.hp > 0);
export function isWater(x, y) {
  const t = tileAt(x, y);
  if (TERRAIN[t].water) return true;
  const flood = TIDES[G.tide].flood;
  return flood >= 1 && t === '.' && (x + y * 2) % 5 === 0 || flood >= 2 && t === '.' && (x * 3 + y) % 4 === 0;
}
export function moveCost(x, y) {
  const t = TERRAIN[tileAt(x, y)];
  if (t.block) return 99;
  if (isWater(x, y) && !t.water) return 2;
  if (t.water && G.tide === 0) return 1;
  return t.cost;
}
export function reachable(u) {
  const mv = u.move - (u.status.slow ? 2 : 0);
  const best = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, from: null }]]);
  const q = [best.get(key(u.x, u.y))];
  while (q.length) {
    q.sort((a, b) => a.cost - b.cost);
    const cur = q.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inB(x, y)) continue;
      const c = moveCost(x, y); if (c >= 99) continue;
      const occ = unitAt(x, y); if (occ && occ.side !== u.side) continue;
      const nc = cur.cost + c;
      if (nc > mv) continue;
      const k = key(x, y);
      if (!best.has(k) || nc < best.get(k).cost) { const n = { x, y, cost: nc, from: cur }; best.set(k, n); q.push(n); }
    }
  }
  for (const [k, v] of best) if (unitAt(v.x, v.y) && unitAt(v.x, v.y) !== u) best.delete(k);
  return best;
}
export function pathTo(u, x, y) {
  const r = reachable(u); let cur = r.get(key(x, y)); if (!cur) return null;
  const path = []; while (cur) { path.unshift({ x: cur.x, y: cur.y }); cur = cur.from; } return path;
}
function mkUnit(def, side, x, y, i) {
  return { id: side + i + def.id, def, name: def.name, role: def.role || def.name, side, x, y,
    hp: side==='foe'?Math.round(def.hp*1.55):def.hp, maxhp: side==='foe'?Math.round(def.hp*1.55):def.hp, move: def.move, range: def.range, dmg: side==='foe'?def.dmg+1:def.dmg, hit: def.hit,
    spd: def.spd, col: def.col, ap: 2, cds: {}, status: {}, shield: 0, xp: def.xp || 0,
    face: side === 'hero' ? 1 : -1, anim: 0, acted: false, intent: null };
}
export function startBattle(mapIdx, mode = 'campaign') {
  G.mapIdx = mapIdx; G.mode = mode; G.round = 1; G.tide = 0; G.over = null; G.sel = null;
  G.action = 'move'; G.ability = null; G.log = []; G.fx = []; G.floats = []; G.beacons = []; G.oilTiles = new Set();
  const map = MAPS[mapIdx]; G.map = map;
  G.grid = map.rows.map(r => r.split(''));
  G.units = [];
  const squad = mode === 'skirmish' ? [0,1,2,3,7,9] : [0,1,2,3,4,8];
  const spots = [[1,1],[1,3],[1,5],[0,4],[2,2],[2,6]];
  squad.forEach((ci, i) => G.units.push(mkUnit(CLASSES[ci], 'hero', spots[i][0], spots[i][1], i)));
  const fspots = [[10,1],[10,3],[10,5],[11,2],[11,6],[9,4],[10,7],[11,4]];
  map.foes.forEach((fid, i) => {
    const def = ENEMIES.find(e => e.id === fid);
    let [x, y] = fspots[i % fspots.length];
    if (fid === 'boss') { x = 9; y = 4; }
    while (unitAt(x, y) || TERRAIN[tileAt(x, y)].block) { x--; if (x < 6) { x = 10; y = (y + 1) % H; } }
    G.units.push(mkUnit(def, 'foe', x, y, i));
  });
  G.stats = { shots: 0, hits: 0, kos: 0, dmg: 0, taken: 0, chains: 0, burned: 0 };
  log(`⚑ ${map.name} — ${map.note}`);
  log(`🔔 Tidebell: ${TIDES[0].name}. ${TIDES[0].desc}`);
  planIntents(); G.screen = 'battle';
}
export const log = (s) => { G.log.unshift(s); G.log = G.log.slice(0, 9); };
export function forecast(att, def, power = null) {
  const t = TERRAIN[tileAt(def.x, def.y)];
  let hit = att.hit - (t.cover || 0);
  if (def.status.lit) hit += 25;
  if (att.status.smoke) hit -= 30;
  if (TERRAIN[tileAt(att.x, att.y)].high && !t.high) hit += 10;
  if (G.tide === 3 && def.status.lit) hit += 10;
  if (G.beacons.some(b => Math.abs(b.x - att.x) + Math.abs(b.y - att.y) <= 2) && att.side === 'hero') hit += 20;
  hit = Math.max(5, Math.min(100, hit));
  let dmg = power ?? att.dmg;
  if (TERRAIN[tileAt(att.x, att.y)].high && !t.high) dmg += 2;
  const crit = def.status.lit ? 25 : 10;
  const counter = def.hp > 0 && dist(att, def) <= def.range ? Math.ceil(def.dmg * 0.6) : 0;
  return { hit, dmg, crit, counter, cover: t.cover || 0 };
}
function float(x, y, text, col) { G.floats.push({ x, y, text, col, t: 0 }); }
function burst(x, y, col, n = 10) { for (let i = 0; i < n; i++) G.fx.push({ x, y, vx: (rng() - .5) * 3, vy: -rng() * 2.5, t: 0, col, r: 2 + rng() * 3 }); }
export function hurt(u, amount, src, opts = {}) {
  if (u.hp <= 0) return 0;
  let a = amount;
  if (u.shield > 0 && !opts.pierce) { const s = Math.min(u.shield, a); u.shield -= s; a -= s; if (s) float(u.x, u.y - .4, '🛡' + s, '#9fd8ff'); }
  u.hp -= a; u.anim = 1;
  if (src && src.side === 'hero') G.stats.dmg += a;
  if (u.side === 'hero') G.stats.taken += a;
  float(u.x, u.y, (a > 0 ? '-' + a : 'BLOCK'), opts.col || (u.side === 'hero' ? '#ff8a7a' : '#ffd76b'));
  burst(u.x, u.y, opts.col || '#ffb35b', a >= 10 ? 16 : 8);
  if (a >= 10) G.shake = Math.min(1, G.shake + .45);
  if (u.hp <= 0) {
    u.hp = 0; burst(u.x, u.y, u.col, 26); G.shake = Math.min(1, G.shake + .6);
    log(`✦ ${u.name} falls${src ? ' to ' + src.name : ''}.`);
    if (u.side === 'foe') G.stats.kos++;
  }
  checkEnd();
  return a;
}
export function strike(att, def, power = null, opts = {}) {
  const f = forecast(att, def, power);
  G.stats.shots += att.side === 'hero' ? 1 : 0;
  att.face = def.x >= att.x ? 1 : -1; att.anim = .6;
  if (rng() * 100 > f.hit && !opts.sure) { float(def.x, def.y, 'MISS ' + f.hit + '%', '#c8d4e8'); log(`${att.name} misses ${def.name} (${f.hit}%).`); return false; }
  if (att.side === 'hero') G.stats.hits++;
  const crit = rng() * 100 < f.crit;
  let dmg = f.dmg + (crit ? Math.ceil(f.dmg * .5) : 0);
  if (opts.backstab && att.x < def.x === (def.face > 0)) dmg *= 2;
  hurt(def, dmg, att, { col: crit ? '#ffe14b' : undefined });
  if (crit) float(def.x, def.y - .7, 'CRIT!', '#ffe14b');
  if (isWater(def.x, def.y)) def.status.soaked = 2;
  if (TERRAIN[tileAt(def.x, def.y)].oil || G.oilTiles.has(key(def.x, def.y))) ignite(def.x, def.y, att);
  if (!opts.noCounter && def.hp > 0 && att.hp > 0 && dist(att, def) <= def.range && rng() * 100 < def.hit - 15) {
    log(`↩ ${def.name} counters ${att.name}.`); hurt(att, Math.ceil(def.dmg * .6), def);
  }
  return true;
}
export function ignite(x, y, src) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy; if (!inB(nx, ny)) continue;
    if (TERRAIN[tileAt(nx, ny)].oil || G.oilTiles.has(key(nx, ny))) {
      G.oilTiles.delete(key(nx, ny)); burst(nx, ny, '#ff7a2e', 14);
      const u = unitAt(nx, ny); if (u) { u.status.burn = 3; G.stats.burned++; hurt(u, 4, src, { col: '#ff7a2e' }); }
    }
  }
}
function chainLightning(att, target, power) {
  const seen = new Set(); let cur = target, dmg = power, jumps = 0;
  while (cur && jumps < 6) {
    seen.add(cur.id); jumps++;
    G.fx.push({ chain: true, x: att.x, y: att.y, x2: cur.x, y2: cur.y, t: 0, col: '#ffe14b' });
    hurt(cur, dmg, att, { col: '#ffe14b' }); cur.status.soaked = 2;
    dmg = Math.max(2, dmg - 2);
    const reach = (isWater(cur.x, cur.y) || G.tide === 2) ? 3 : 2;
    cur = foes().filter(f => !seen.has(f.id) && Math.abs(f.x - cur.x) + Math.abs(f.y - cur.y) <= reach && (isWater(f.x, f.y) || f.status.soaked || Math.abs(f.x - cur.x) + Math.abs(f.y - cur.y) <= 1))
      .sort((a, b) => dist(a, target) - dist(b, target))[0] || null;
    att = seen.size ? [...G.units].find(u => u.id === [...seen].pop()) : att;
  }
  G.stats.chains = Math.max(G.stats.chains, jumps);
  log(`ϟ Tidechain arcs through ${jumps} foe${jumps > 1 ? 's' : ''}!`);
  return jumps;
}
export function useAbility(u, abId, tx, ty) {
  const ab = ABILITIES[abId]; const target = unitAt(tx, ty);
  u.cds[abId] = ab.cd; u.ap -= 1; u.acted = true;
  log(`${ab.icon} ${u.name}: ${ab.name}.`);
  const foesIn = (r) => foes().filter(f => Math.abs(f.x - tx) + Math.abs(f.y - ty) <= r);
  switch (ab.kind) {
    case 'dmg': if (target) strike(u, target, ab.power, { backstab: abId === 'stab' }); break;
    case 'aoe': {
      const cx = ab.range === 0 ? u.x : tx, cy = ab.range === 0 ? u.y : ty;
      burst(cx, cy, '#ffb35b', 22); G.shake = Math.min(1, G.shake + .35);
      for (const f of foes().filter(f => Math.abs(f.x - cx) + Math.abs(f.y - cy) <= ab.radius)) {
        if (abId === 'toll') { f.status.stun = 1; hurt(f, ab.power, u); }
        else if (abId === 'drown') { f.status.soaked = 2; f.status.slow = 1; hurt(f, ab.power, u, { col: '#5bb8d6' }); }
        else if (abId === 'smoke') { f.status.smoke = 1; hurt(f, ab.power, u, { col: '#c8d4e8' }); }
        else strike(u, f, ab.power, { noCounter: true });
      }
      if (abId === 'mortar') for (const h of heroes().filter(h => Math.abs(h.x - cx) + Math.abs(h.y - cy) <= 1 && h !== u)) hurt(h, 4, u);
      if (abId === 'aurora') for (const f of foesIn(ab.radius)) f.status.lit = 2;
      break; }
    case 'chain': if (target) chainLightning(u, target, ab.power); break;
    case 'heal': {
      const t = target && target.side === 'hero' ? target : u;
      const healed = Math.min(ab.power, t.maxhp - t.hp); t.hp += healed; delete t.status.soaked;
      float(t.x, t.y, '+' + healed, '#7fe89a'); burst(t.x, t.y, '#7fe89a', 12);
      if (abId === 'feast') for (const h of heroes().filter(h => dist(h, u) <= 1 && h !== u)) { h.hp = Math.min(h.maxhp, h.hp + 8); float(h.x, h.y, '+8', '#7fe89a'); }
      break; }
    case 'shield': { const t = target && target.side === 'hero' ? target : u; t.shield += ab.power; float(t.x, t.y, '🛡+' + ab.power, '#9fd8ff'); break; }
    case 'push': case 'pull': if (target) {
      strike(u, target, ab.power, { noCounter: true });
      const dx = Math.sign(target.x - u.x) * (ab.kind === 'push' ? 1 : -1), dy = Math.sign(target.y - u.y) * (ab.kind === 'push' ? 1 : -1);
      for (let i = 0; i < ab.dist && target.hp > 0; i++) {
        const nx = target.x + (Math.abs(target.x - u.x) >= Math.abs(target.y - u.y) ? dx : 0);
        const ny = target.y + (Math.abs(target.x - u.x) >= Math.abs(target.y - u.y) ? 0 : dy);
        if (!inB(nx, ny) || TERRAIN[tileAt(nx, ny)].block || unitAt(nx, ny)) { hurt(target, 3, u); float(target.x, target.y, 'SLAM +3', '#ffd76b'); break; }
        target.x = nx; target.y = ny;
        if (isWater(nx, ny)) { target.status.soaked = 2; float(nx, ny, 'SOAKED', '#5bb8d6'); }
      } } break;
    case 'status': if (target) { strike(u, target, ab.power, { noCounter: true }); target.status[ab.status] = ab.status === 'burn' ? 3 : 2; float(target.x, target.y - .6, ab.status.toUpperCase(), '#ffd76b'); } break;
    case 'dash': u.x = tx; u.y = ty; burst(tx, ty, u.col, 14); break;
    case 'overwatch': u.status.overwatch = 1; float(u.x, u.y - .6, 'OVERWATCH', '#9fd8ff'); break;
    case 'buff': { const t = target && target.side === 'hero' ? target : u; t.ap += 1; t.hit += 20; float(t.x, t.y - .6, '+1 AP', '#ffe14b'); break; }
    case 'buffall': for (const h of heroes()) { h.hit += 15; float(h.x, h.y - .6, '+15 HIT', '#ffe14b'); } break;
    case 'oil': for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inB(tx + dx, ty + dy)) G.oilTiles.add(key(tx + dx, ty + dy)); break;
    case 'beacon': G.beacons.push({ x: tx, y: ty }); burst(tx, ty, '#ffe14b', 18); break;
  }
  checkEnd();
}
export function moveUnit(u, x, y) {
  const path = pathTo(u, x, y); if (!path) return false;
  u.x = x; u.y = y; u.ap -= 1; u.acted = true; u.face = path.length > 1 && path[path.length-1].x < path[0].x ? -1 : 1;
  if (isWater(x, y)) { u.status.soaked = 2; float(x, y, 'SOAKED', '#5bb8d6'); }
  if (TERRAIN[tileAt(x, y)].kelp) float(x, y, 'KELP -cover', '#7fe89a');
  for (const h of heroes().filter(h => h.status.overwatch)) { /* heroes overwatch foes only */ }
  return true;
}
function planIntents() {
  for (const f of foes()) {
    const near = heroes().sort((a, b) => dist(a, f) - dist(b, f))[0];
    f.intent = near ? { target: near.name, icon: f.def.ai === 'support' ? '✚' : dist(f, near) <= f.range ? '⚔' : '➤' } : null;
  }
}
export function dangerTiles() {
  const s = new Set();
  for (const f of foes()) for (const v of reachable(f).values())
    for (let dy = -f.range; dy <= f.range; dy++) for (let dx = -f.range; dx <= f.range; dx++)
      if (Math.abs(dx) + Math.abs(dy) <= f.range && inB(v.x + dx, v.y + dy)) s.add(key(v.x + dx, v.y + dy));
  return s;
}
function foeTurn(f) {
  if (f.hp <= 0) return;
  if (f.status.stun) { log(`🔔 ${f.name} is stunned by the toll.`); delete f.status.stun; return; }
  if (f.status.burn) { hurt(f, 3, null, { col: '#ff7a2e' }); f.status.burn--; if (f.hp <= 0) return; }
  if (f.status.lit && f.def.id !== 'lantern') hurt(f, 2, null, { col: '#ffe14b' });
  if (f.hp <= 0) return;
  const ai = f.def.ai;
  if (ai === 'support') {
    const hurtAlly = foes().filter(a => a !== f && a.hp < a.maxhp * .6).sort((a, b) => a.hp - b.hp)[0];
    if (hurtAlly && dist(f, hurtAlly) <= 3) { hurtAlly.hp = Math.min(hurtAlly.maxhp, hurtAlly.hp + 8); float(hurtAlly.x, hurtAlly.y, '+8 ♪', '#e88ca0'); log(`♪ ${f.name} sings ${hurtAlly.name} back up.`); return; }
  }
  let acts = 2;
  while (acts-- > 0 && f.hp > 0 && heroes().length) {
    const targets = heroes().sort((a, b) => (dist(a, f) + a.hp * .08) - (dist(b, f) + b.hp * .08));
    const t = targets[0];
    if (dist(f, t) <= f.range) { strike(f, t); continue; }
    if (f.status.root) { log(`▦ ${f.name} is rooted.`); break; }
    const reach = [...reachable(f).values()];
    let best = null, bestScore = 1e9;
    for (const v of reach) {
      const d = Math.abs(v.x - t.x) + Math.abs(v.y - t.y);
      let score = ai === 'kite' ? Math.abs(d - f.range) * 3 + v.cost * .2 : d * 3 + v.cost * .2;
      if (ai === 'flank' && v.x < t.x) score -= 2;
      if (isWater(v.x, v.y)) score += 1.5;
      if (TERRAIN[tileAt(v.x, v.y)].cover) score -= 1;
      if (score < bestScore) { bestScore = score; best = v; }
    }
    if (best && (best.x !== f.x || best.y !== f.y)) {
      f.x = best.x; f.y = best.y; f.face = t.x >= f.x ? 1 : -1;
      if (isWater(f.x, f.y)) f.status.soaked = 2;
      for (const h of heroes().filter(h => h.status.overwatch && dist(h, f) <= h.range)) {
        delete h.status.overwatch; log(`⛨ ${h.name} overwatch shot!`); strike(h, f, null, { noCounter: true });
        if (f.hp <= 0) return;
      }
    } else break;
  }
}
export function endRound() {
  for (const f of [...foes()].sort((a, b) => b.spd - a.spd)) foeTurn(f);
  if (G.over) return;
  G.round++;
  G.tide = (G.tide + 1) % 4;
  log(`🔔 Tidebell tolls: ${TIDES[G.tide].name} — ${TIDES[G.tide].desc}`);
  for (const u of G.units) {
    if (u.hp <= 0) continue;
    u.ap = 2; u.acted = false;
    for (const k in u.cds) if (u.cds[k] > 0) u.cds[k]--;
    for (const k of ['soaked','lit','root','slow','smoke']) if (u.status[k]) { u.status[k]--; if (!u.status[k]) delete u.status[k]; }
    if (u.side === 'hero' && u.status.burn) { hurt(u, 3, null, { col: '#ff7a2e' }); u.status.burn--; }
    if (isWater(u.x, u.y)) u.status.soaked = 2;
  }
  G.sel = null; G.action = 'move'; G.ability = null;
  planIntents(); checkEnd(true);
}
export function checkEnd(roundEnd = false) {
  if (G.over || G.screen !== 'battle') return;
  const obj = G.map.obj;
  if (!heroes().length) { G.over = 'defeat'; log('The lanterns go out.'); return; }
  if (obj === 'seize' && roundEnd && G.round >= 3 && heroes().some(h => TERRAIN[tileAt(h.x, h.y)].shrine)) { G.over = 'victory'; return; }
  if (obj === 'survive' && G.round > (G.mapIdx === 9 ? 7 : 6)) { G.over = 'victory'; return; }
  if (!foes().length) G.over = 'victory';
  if (G.over === 'victory') {
    G.unlocked = Math.max(G.unlocked, Math.min(MAPS.length, G.mapIdx + 2));
    G.wins[G.mapIdx] = Math.min(G.wins[G.mapIdx] || 99, G.round);
    log('☀ The quay is ours. Ledger closed.');
  }
}
// Greedy bot: proves the battle is winnable/playable end to end without a human.
export function botPlay(maxRounds = 30) {
  let guard = 0;
  while (!G.over && G.round <= maxRounds && guard++ < 400) {
    for (const h of heroes()) {
      let steps = 0;
      while (h.ap > 0 && h.hp > 0 && foes().length && steps++ < 4) {
        const inRange = foes().filter(f => dist(h, f) <= h.range).sort((a, b) => a.hp - b.hp)[0];
        const ab = (h.def.ab || []).find(a => !h.cds[a] && ABILITIES[a].kind === 'chain' && foes().some(f => dist(h, f) <= ABILITIES[a].range));
        if (ab) { const t = foes().filter(f => dist(h, f) <= ABILITIES[ab].range)[0]; useAbility(h, ab, t.x, t.y); continue; }
        if (inRange) { h.ap--; strike(h, inRange); continue; }
        const t = foes().sort((a, b) => dist(a, h) - dist(b, h))[0];
        const reach = [...reachable(h).values()].sort((a, b) =>
          (Math.abs(a.x - t.x) + Math.abs(a.y - t.y)) - (Math.abs(b.x - t.x) + Math.abs(b.y - t.y)));
        const dest = reach[0];
        if (dest && (dest.x !== h.x || dest.y !== h.y)) moveUnit(h, dest.x, dest.y); else break;
      }
    }
    if (!G.over) endRound();
  }
  return { over: G.over, round: G.round, heroesLeft: heroes().length, foesLeft: foes().length, stats: G.stats };
}
