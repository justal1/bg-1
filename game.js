/* The running game: areas, movement, orders, combat in 6-second rounds, monster minds, dialogue effects, saving. */
const G = { on: false, party: [], units: [], sel: [], flags: {}, quests: {}, bag: {}, gold: 0, likes: {}, world: {}, zones: [], log: [], opt: { start: true, down: true, ai: true, speed: 1, diff: 'core' } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), REACH = 1.6, alive = u => !u.dead && u.hp > 0, sees = u => G.vis?.[G.idx(u.x, u.y)] == 2;
G.idx = (x, y) => Math.floor(y) * G.W + Math.floor(x);
G.hostile = (a, b) => (a.side == 'foe') != (b.side == 'foe') && a.side != 'neutral' && b.side != 'neutral';
G.byId = id => G.units.find(u => u.id == id); G.lead = () => G.party.find(alive) || G.party[0];
G.killed = g => { const all = Object.entries(G.adv.areas).flatMap(([id, a]) => a.things.map((t, i) => [id, t, i]).filter(([, t]) => t.group == g)); return all.length > 0 && all.every(([id, t, i]) => { const w = G.world[id]; if (!w) return false; const u = (id == G.areaId ? G.units : w.units).find(u => u.thing == i); return w.made[i] ? !u || u.dead : false; }); };

/* ---- starting, areas ---- */
G.begin = (adv, heroes) => {
  G.camp = null; G.rise = 0; R.carry = {};
  Object.assign(G, { adv, party: [], units: [], sel: [], flags: {}, quests: {}, bag: { potion: 2 }, gold: 50, likes: {}, world: {}, zones: [], log: [], areaId: null, rests: 0, nights: 0, over: false }); R.custom = adv; R.now = 0; R.seed = Date.now() & 0xffffff;
  G.setDiff(G.opt.diff); G.party = heroes; for (const u of heroes) u.side = 'party'; G.sel = heroes.map(u => u.id); V.frame(); G.on = true; G.enter(adv.start.area, adv.start.x, adv.start.y, true); if (adv.intro?.length) UI.pages(adv.title, adv.intro);
};
G.person = id => {
  const p = G.adv.people[id]; let u;
  if (p.mon || !p.cls) { u = R.makeMonster(p.mon || 'commoner', { name: p.name, side: 'neutral', look: p.look }); if (!p.mon) { u.look.gear = p.look?.gear; } }
  else { u = R.makeChar({ ...p, level: p.level || G.adv.level || 1 }); u.side = 'neutral'; if (u.cls == 'wizard') u.use = 'spell'; }
  u.person = id; return u;
};
G.enter = (id, x, y, first) => {
  const a = G.adv.areas[id]; if (!a) return; if (G.areaId) { G.world[G.areaId].units = G.units.filter(u => !G.party.includes(u)); }
  G.areaId = id; G.area = a; G.H = a.rows.length; G.W = a.rows[0].length; G.zones = []; G.combat = false; G.order = {}; const w = G.world[id] ||= { units: [], made: {}, open: {}, fired: {}, spotted: {}, seen: new Array(G.H * G.W).fill(0) };
  a.things.forEach((t, i) => { if ((t.k == 'npc' || t.k == 'mon') && !w.made[i] && !t.hidden && Story.test(t.if, G)) G.make(t, i, w); });
  G.units = [...w.units, ...G.party]; G.vis = Uint8Array.from(w.seen); G.solids(); const spots = G.around(x + .5, y + .5, G.party.length); G.party.forEach((u, i) => { u.x = spots[i].x; u.y = spots[i].y; u.order = u.path = null; u.ang = -Math.PI / 2; if (!u.dead && u.hp <= 0) u.hp = 1; });
  V.load(a); G.dress(); G.look(); V.fog(G.vis, 0, true); const L = G.lead(); V.focus.set(L.x, 0, L.y); UI.refresh(); UI.place(a.name); if (!first) G.save('auto');
};
G.through = t => t.to[0] == 'road' ? G.camp && G.depart() : G.enter(...t.to); // 'road' leads out to the map of the journey
G.make = (t, i, w) => { if (t.k == 'npc' && G.party.some(u => u.person == t.id)) return; const u = t.k == 'npc' ? G.person(t.id) : R.makeMonster(t.m, { name: t.n }); Object.assign(u, { x: t.x + .5, y: t.y + .5, ang: hash(t.x, t.y) * 6, thing: i, group: t.group }); w.made[i] = 1; w.units.push(u); G.toughen(u); return u; };
G.things = () => G.area.things.map((t, i) => ({ t, i })); G.st = () => G.world[G.areaId];
G.size = t => [t.w || 1, t.h || 1];
G.solids = () => {
  const n = G.W * G.H, s = G.solid = new Uint8Array(n), d = G.dark = new Uint8Array(n), sl = G.slow = new Uint8Array(n), st = G.st(); for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) { const q = Story.TILES[G.area.rows[y][x]], i = y * G.W + x; s[i] = q.solid ? 1 : 0; d[i] = q.dark ? 1 : 0; sl[i] = q.slow ? 1 : 0; }
  for (const { t } of G.things()) if (t.k == 'prop' && t.p == 'house') for (let y = t.y; y < Math.min(G.H, t.y + (t.h || 4)); y++) for (let x = t.x; x < Math.min(G.W, t.x + (t.w || 6)); x++) if (!G.area.things.some(e => (e.k == 'exit' || e.k == 'door') && x >= e.x && y >= e.y && x < e.x + (e.w || 1) && y < e.y + (e.h || 1))) s[y * G.W + x] = d[y * G.W + x] = 1; // nobody walks or sees through a building, except at a way in
  for (const { t, i } of G.things()) { const k = t.y * G.W + t.x; if (t.k == 'prop' && t.p != 'house' && Story.PROPS[t.p]?.[1]) s[k] = 1; if (t.k == 'chest') s[k] = 1; if (t.k == 'door' && !st.open[i]) { const [w, h] = G.size(t); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) s[k + a + b * G.W] = d[k + a + b * G.W] = 1; } }
};
G.door = (t, i) => { // an unfound secret door looks like the wall around it
  const st = G.st(), [w, h] = G.size(t); let m; if (t.secret && !st.spotted[i] && !st.open[i]) { const near = [[-1, 0], [w, 0], [0, -1], [0, h]].map(([a, b]) => G.area.rows[t.y + b]?.[t.x + a]).find(c => '#WR'.includes(c || ' ') && c) || '#'; m = group(box(w, .34, h, { '#': '#767c76', W: '#8a6440', R: '#56605b' }[near] || '#767c76', 0, .17, 0)); }
  else m = group(box(w > h ? w : .16, 1.35, w > h ? .16 : h, t.lock ? '#6f5a2c' : WD, 0, .67, 0), ...[.3, 1.05].map(y => box(w > h ? w : .2, .1, w > h ? .2 : h, '#3c4442', 0, y, 0)), sph(.07, GOLD, w > h ? .12 : .1, .68, w > h ? .1 : .12)); m.position.set(t.x + w / 2, 0, t.y + h / 2); m.visible = !st.open[i]; return m; };
G.find = (t, i, P) => { // secret doors: a sharp eye notices, and everyone who comes close gets one search
  const st = G.st(); if (st.spotted[i] || st.open[i]) return; let who = Story.split(t.known).length && Story.test(t.known, G) ? P.find(p => G.gap(p, t) < 5) : P.find(p => G.gap(p, t) < 4 && R.passive(p) >= t.secret); if (!who && !G.combat) for (const p of P) { const k = 'search' + i + p.id; if (!who && G.gap(p, t) < 2.5 && !st[k]) { st[k] = 1; if (R.check(p, 'perception', t.secret, { quiet: 1 })) who = p; } }
  if (!who) return; st.spotted[i] = 1; V.stage.remove(G.meshes[i]); V.stage.add(G.meshes[i] = G.door(t, i)); R.say(`${who.name} finds a secret door`, 'good'); UI.say(`${who.name} finds a secret door.`); Sound.play('click'); };
G.dress = () => { // scenery meshes for the things in this area
  G.meshes = {}; const st = G.st(); for (const { t, i } of G.things()) {
    let m; if (t.k == 'prop') { m = V.prop(t.p, t); m.position.set(t.x + (t.p == 'house' ? (t.w || 6) / 2 : .5), 0, t.y + (t.p == 'house' ? (t.h || 4) / 2 : .5)); V.light(m.position.x, m.position.z + (t.p == 'house' ? (t.h || 4) / 2 + .6 : .1), t.p); }
    else if (t.k == 'chest') { m = V.prop('chest', t); m.position.set(t.x + .5, 0, t.y + .5); if (st.open[i]) m.children[1].rotation.x = -1.1; }
    else if (t.k == 'door') { m = G.door(t, i); }
    else if (t.k == 'exit') { const [w, h] = G.size(t); m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#8fe0d0', transparent: true, opacity: .2, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(t.x + w / 2, .05, t.y + h / 2); m.userData.own = 1; }
    else if (t.k == 'trap') { const [w, h] = G.size(t); m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#e0453a', transparent: true, opacity: .4, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(t.x + w / 2, .05, t.y + h / 2); m.visible = !!st.spotted[i] && !st.fired[i]; m.userData.own = 1; }
    if (m) { V.stage.add(m); G.meshes[i] = m; }
  }
};

/* ---- sight and paths ---- */
G.los = (a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d * 4), bi = G.idx(b.x, b.y); for (let i = 1; i < n; i++) { const k = G.idx(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n); if (G.dark[k] && k != bi) return false; } return true; };
G.look = () => {
  const s = G.st().seen; if (G.litAt?.length != s.length || G.litFor != s) { G.litAt = new Float64Array(s.length).fill(-9); G.litFor = s; } for (let i = 0; i < G.vis.length; i++) G.vis[i] = V.t - G.litAt[i] < .8 && V.t >= G.litAt[i] ? 2 : s[i]; /* what was just in sight lingers, so edges do not blink */ const near = new Uint8Array(s.length); const dim = ['crypt', 'night'].includes(G.area.mood);
  for (const u of G.party) if (!u.dead) { const r = dim && !SRD.RACES[u.race].dark ? 8 : dim ? 10 : 13; for (let y = Math.max(0, Math.floor(u.y - r)); y <= Math.min(G.H - 1, u.y + r); y++) for (let x = Math.max(0, Math.floor(u.x - r)); x <= Math.min(G.W - 1, u.x + r); x++) { const i = y * G.W + x; if (near[i]) continue; if (Math.hypot(x + .5 - u.x, y + .5 - u.y) <= r && G.los(u, { x: x + .5, y: y + .5 })) { near[i] = 1; G.vis[i] = 2; G.litAt[i] = V.t; s[i] = 1; } } }
  for (const t of G.area.things) if (t.k == 'prop' && t.p == 'house') { const own = []; for (let y = t.y; y < Math.min(G.H, t.y + (t.h || 4)); y++) for (let x = t.x; x < Math.min(G.W, t.x + (t.w || 6)); x++) own.push(y * G.W + x); if (own.some(i => near[i])) for (const i of own) { G.vis[i] = 2; G.litAt[i] = V.t; s[i] = 1; } } // see one wall of a building and you see the roof
};
G.free = (x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H && !G.solid[G.idx(x, y)];
G.around = (x, y, n, who) => { // n open spots near a point, reachable from it
  const out = [], seen = new Set(), q = [[Math.floor(x), Math.floor(y)]]; while (q.length && out.length < n) { const [a, b] = q.shift(), k = a + ',' + b; if (seen.has(k)) continue; seen.add(k); if (!G.free(a, b)) { if (seen.size > 1) continue; } else if (!who || !G.units.some(u => alive(u) && !who.includes(u) && Math.hypot(u.x - a - .5, u.y - b - .5) < .7)) out.push({ x: a + .5, y: b + .5 }); q.push([a, b + 1], [a + 1, b], [a - 1, b], [a, b - 1], [a + 1, b + 1], [a - 1, b + 1], [a + 1, b - 1], [a - 1, b - 1]); if (seen.size > 400) break; }
  while (out.length < n) out.push(out[0] || { x, y }); return out;
};
G.clear = (x, y, to) => { let b = null, bd = 1e9; for (let j = -9; j < 10; j++) for (let i = -9; i < 10; i++) { const p = { x: Math.floor(x + i) + .5, y: Math.floor(y + j) + .5 }, d = Math.hypot(p.x - x, p.y - y) + (to ? dist(p, to) * .2 : 0); if (d < bd && G.free(p.x, p.y)) { bd = d; b = p; } } return b; }; // the closest open tile to somewhere solid
G.path = (u, tx, ty, near = 0) => { // A* over tiles. near: stop once within this distance and in sight
  const W = G.W, N = W * G.H, st = G.idx(u.x, u.y), gx = Math.floor(tx), gy = Math.floor(ty), cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), occ = new Uint8Array(N);
  for (const o of G.units) if (o != u && alive(o) && !(o.path && !G.combat) && !(u.side == 'party' && o.side == 'party' && !G.combat)) occ[G.idx(o.x, o.y)] = 1; if (u.side == 'party') for (const { t, i } of G.things()) if (t.k == 'trap' && G.st().spotted[i] && !G.st().fired[i]) { const [w, h] = G.size(t); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) occ[(t.y + b) * W + t.x + a] = 2; }
  const h = [], push = (i, f) => { h.push([f, i]); let c = h.length - 1; while (c) { const p = c - 1 >> 1; if (h[p][0] <= h[c][0]) break; [h[p], h[c]] = [h[c], h[p]]; c = p; } }, pop = () => { const r = h[0], l = h.pop(); if (h.length) { h[0] = l; let c = 0; for (; ;) { let m = c, a = 2 * c + 1; if (h[a]?.[0] < h[m][0]) m = a; if (h[a + 1]?.[0] < h[m][0]) m = a + 1; if (m == c) break; [h[m], h[c]] = [h[c], h[m]]; c = m; } } return r[1]; };
  const H = i => Math.hypot(i % W - gx, Math.floor(i / W) - gy); cost[st] = 0; push(st, H(st)); let best = st, bh = H(st), goal = -1, left = 5000;
  while (h.length && left--) {
    const i = pop(), x = i % W, y = Math.floor(i / W), d = Math.hypot(x + .5 - tx, y + .5 - ty); if (near ? d <= near && !(occ[i] && i != st) && G.los({ x: x + .5, y: y + .5 }, { x: tx, y: ty }) : x == gx && y == gy) { goal = i; break; } if (H(i) < bh && !(occ[i] && i != st)) { bh = H(i); best = i; }
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (!a && !b) continue; const nx = x + a, ny = y + b, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= G.H || G.solid[k]) continue; if (a && b && (G.solid[y * W + nx] || G.solid[ny * W + x])) continue; const c = cost[i] + (a && b ? 1.414 : 1) * (G.slow[k] ? 2 : 1) + (occ[k] == 1 ? 6 : occ[k] ? 40 : 0); if (c < cost[k]) { cost[k] = c; from[k] = i; push(k, c + H(k)); } }
  }
  let i = goal < 0 ? best : goal; const p = []; while (i != st && i >= 0) { p.unshift({ x: i % W + .5, y: Math.floor(i / W) + .5 }); i = from[i]; }
  const open = (a, b) => { const d = dist(a, b), n = Math.ceil(d * 5), ox = (b.y - a.y) / d * .32, oy = (a.x - b.x) / d * .32; for (let j = 0; j <= n; j++) { const x = a.x + (b.x - a.x) * j / n, y = a.y + (b.y - a.y) * j / n; for (const s of [-1, 0, 1]) { if (!G.free(x + ox * s, y + oy * s)) return false; const k = G.idx(x + ox * s, y + oy * s); if ((occ[k] && k != st) || G.slow[k] != G.slow[st]) return false; } } return true; };
  const q = []; let a = u; for (let j = 0; j < p.length;) { let m = j; while (m + 1 < p.length && m - j < 24 && open(a, p[m + 1])) m++; q.push(a = p[m]); j = m + 1; } q.ok = goal >= 0; return q; // straight lines where the way is clear
};

/* ---- orders ---- */
G.give = (u, o) => { u.order = o; u.path = null; u.think = 0; u.auto = false; };
G.moveTo = (us, x, y) => { us = us.filter(alive); if (!us.length) return; if (!G.free(x, y)) { let p = G.around(x, y, 1)[0]; if (!G.free(p.x, p.y)) p = G.clear(x, y, us[0]) || p; x = p.x; y = p.y; } const sp = G.around(x, y, us.length, us); us.forEach((u, i) => G.give(u, { k: 'move', x: sp[i].x, y: sp[i].y })); V.ring(x, y, .5, '#7fe08a', .4); };
G.attackable = (u, t) => alive(t) && G.hostile(u, t);
G.near = (u, t) => ({ dist: dist(u, t) * 5, near: G.units.some(o => G.hostile(u, o) && alive(o) && !R.helpless(o) && dist(u, o) <= REACH), flank: G.units.some(o => o != u && o != t && o.side == u.side && alive(o) && !R.helpless(o) && dist(o, t) <= REACH) });
G.range = (u, atk) => { if (!u.pc) return atk?.range ? Math.min(7, atk.range / 5) : REACH; /* close enough to be seen in the dark: no sniping from nowhere */ if (u.use == 'spell') return Math.min(12, SRD.SPELLS[G.cantrip(u)].range / 5); const w = R.weapon(u); return w.range ? Math.min(14, w.range / 5) : REACH; };
G.cantrip = u => u.cls == 'cleric' ? 'sacredflame' : 'firebolt';
G.face = (u, t) => { u.ang = Math.atan2(t.y - u.y, t.x - u.x); };
G.swing = (u, t, o) => { G.face(u, t); u.animT = V.t; u.animC = false; const w = u.pc ? (o?.off ? R.item(u.eq.off) : R.weapon(u)) : o?.atk || u.atks[0]; if (w.range > 5) { Sound.play('bow'); V.bolt(u, { x: t.x, y: t.y }, w.cond == 'restrained' ? '#e6e6da' : '#d9cba6', () => { if (alive(t)) R.attack(u, t, G.near(u, t), o); }, { arrow: !w.cond, }); } else { Sound.play('swing'); R.attack(u, t, G.near(u, t), o); } };
G.inArea = (s, u, x, y) => { // units caught by a spell aimed at x, y
  const r = s.size / 5, ang = Math.atan2(y - u.y, x - u.x); return G.units.filter(t => !t.dead && (s.shape == 'sphere' ? Math.hypot(t.x - x, t.y - y) <= r && G.los({ x, y }, t) : t != u && dist(u, t) <= r + .3 && G.los(u, t) && (() => { let d = Math.atan2(t.y - u.y, t.x - u.x) - ang; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); return s.shape == 'line' ? d < 1.5 && Math.abs(Math.sin(d)) * dist(u, t) < .75 : d < (s.wide ? .85 : .5) || dist(u, t) < .9; })()));
};
G.castNow = (u, k, o) => {
  const s = SRD.SPELLS[k], t = o.t && G.byId(o.t); if (!R.canCast(u, k, o.scroll)) return; if (o.scroll) { if (!G.bag[o.scroll]) return; G.take(o.scroll, 1); }
  let T = [], p = t || { x: o.x ?? u.x, y: o.y ?? u.y }; if (s.target != 'self') G.face(u, p); u.animT = V.t; u.animC = true; Sound.play('cast'); V.ring(u.x, u.y, 1, s.col);
  if (s.shape) T = G.inArea(s, u, p.x, p.y).filter(x => x.side != 'neutral' || s.dmg); else if (t) { T = [t]; if (s.many) T = [t, ...G.units.filter(a => a != t && a.side == t.side && alive(a) && dist(a, t) <= 6).sort((a, b) => dist(a, t) - dist(b, t))].slice(0, s.many); }
  const go = () => {
    R.cast(u, k, T, x => G.near(u, x), o); for (const x of T) if (x.side == 'neutral' && s.dmg) G.anger(x);
    if (s.shape == 'sphere') { V.burst(p.x, p.y, s.size / 5, s.col); Sound.play(s.dmg ? 'boom' : 'magic'); G.shake = s.dmg ? .35 : 0; } else for (const x of T) V.ring(x.x, x.y, .8, s.col);
    if (s.zone) G.zones.push({ k: s.zone, x: p.x, y: p.y, r: s.size / 5, dc: R.dc(u), by: u.id, until: R.now + s.dur, in: {} }); if (s.step) { V.burst(u.x, u.y, .6, s.col); const q = G.around(p.x, p.y, 1, [u])[0]; u.x = q.x; u.y = q.y; V.burst(u.x, u.y, .6, s.col); }
  };
  if (s.shape == 'cone') { V.cone(u.x, u.y, u.ang, s.size / 5, s.wide ? .8 : .47, s.col); Sound.play('boom'); go(); } else if (s.shape == 'line') { for (let i = 1; i < 40; i++) { const q = { x: u.x + Math.cos(u.ang) * i / 2, y: u.y + Math.sin(u.ang) * i / 2 }; if (!G.free(q.x, q.y) && G.dark[G.idx(q.x, q.y)]) break; V.spark(q.x, .8, q.y, s.col, .5, .5); } Sound.play('zap'); go(); }
  else if (s.range > 5 && (s.dmg || s.zone || s.pool) && dist(u, p) > 1) { // the slot is spent when it lands; hold the action meanwhile
    u.busy = 1; V.bolt(u, { x: p.x, y: p.y }, s.col, () => { u.busy = 0; if (!u.dead) go(); });
  } else go();
};
G.anger = u => { if (u.side != 'neutral') return; if (G.adv.people[u.person]?.companion || u.mon) { G.fight(u); } };
G.fight = u => { u.side = 'foe'; u.awake = true; u.xpv ||= 200; G.party = G.party.filter(x => x != u); G.sel = G.sel.filter(i => i != u.id); u.order = null; if (u.group) for (const g of G.units) if (g.group == u.group) g.awake = true; UI.refresh(); };

/* ---- one unit, one tick ---- */
G.stepUnit = (u, dt) => {
  u.moving = false; if (u.dead) return; u.rt -= dt; if (u.rt <= 0) { u.rt += 6; R.newRound(u); G.round(u); } if (!alive(u)) { u.order = u.path = null; return; }
  if (u.wait > 0) { u.wait -= dt; return; } u.cool = Math.max(0, (u.cool || 0) - dt); if (R.helpless(u) || u.busy) return;
  if (R.has(u, 'turned') || R.has(u, 'fleeing') || (R.has(u, 'frightened') && u.side == 'party' && u.auto)) { if (!u.path?.length) { const e = G.units.filter(o => G.hostile(u, o) && alive(o)).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (e) { let b = null, bd = 0; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, p = { x: u.x + Math.cos(a) * 5, y: u.y + Math.sin(a) * 5 }; if (G.free(p.x, p.y) && dist(p, e) > bd) { bd = dist(p, e); b = p; } } if (b) u.path = G.path(u, b.x, b.y); } } G.walk(u, dt); return; }
  if (u.sw > 0) { const t = G.byId(u.swT); if (!t || !alive(t) || dist(u, t) > G.range(u, u.swA) + .5) u.sw = 0; else if (!u.cool) { u.sw--; u.cool = .7; G.swing(u, t, { atk: u.swA }); } return; }
  const o = u.order; if (!o) { if (u.side == 'foe') G.mind(u, dt); else if (u.side == 'party' && G.combat && G.opt.ai && !R.has(u, 'hidden')) G.script(u, dt); return; }
  if (o.k == 'move') { if (!u.path) u.path = G.path(u, o.x, o.y); G.walk(u, dt); if (!u.path?.length) { u.order = null; if (!u.auto) u.itch = 2.5; } return; } // someone you moved stays put for a moment before acting alone
  if (o.k == 'atk') {
    const t = G.byId(o.t); if (!t || !alive(t) || !G.hostile(u, t) || (u.side == 'party' && !sees(t) && !u.path)) { u.order = u.path = null; return; } const a = u.pc ? null : o.atk || u.atks[0], r = G.range(u, a), d = dist(u, t);
    if ((d <= r || (d <= r + .35 && u.path && !u.path.length)) && G.los(u, t)) { if (d <= r) u.path = null; G.face(u, t); if (u.cool) return; // in a crowded doorway there may be no step closer: near enough is near enough
      if (u.act) { if (u.use == 'spell' && u.pc) { G.castNow(u, G.cantrip(u), { t: t.id }); u.cool = .7; return; } u.act = 0; u.sw = a?.recharge ? 1 : R.swings(u); u.swT = t.id; u.swA = a; if (a?.recharge) { u.spent = a.recharge; u.order = null; } }
      else if (u.pc && u.bonus && u.use == 'main' && u.eq.off && R.item(u.eq.off).type == 'weapon' && R.is(R.weapon(u), 'light') && R.is(R.item(u.eq.off), 'light')) { u.bonus = 0; u.cool = .7; G.swing(u, t, { off: true }); }
      if ((u.side == 'foe' || u.auto) && R.now > (o.until || 0)) u.order = null; return; }
    if ((u.auto || !u.pc) && o.until && R.now > o.until + 2) { u.order = null; return; } // look again at who matters most
    u.think = (u.think || 0) - dt; if (!u.path || u.think <= 0) { u.path = G.path(u, t.x, t.y, r - .05); u.think = .6 + R.rnd() * .3; } G.walk(u, dt); return;
  }
  if (o.k == 'cast') {
    const s = SRD.SPELLS[o.sp], t = o.t && G.byId(o.t); if ((o.t && (!t || (t.dead && s.target != 'dead'))) || (!R.canCast({ ...u, act: 1, bonus: 1 }, o.sp, o.scroll))) { u.order = null; return; } const p = t || (o.x != null ? o : u), r = s.shape && s.shape != 'sphere' ? 99 : Math.max(REACH, (s.range || 0) / 5);
    if (dist(u, p) <= r && (r == 99 || G.los(u, p))) { u.path = null; if (!u.cool && R.canCast(u, o.sp, o.scroll)) { u.cool = .6; u.order = null; G.castNow(u, o.sp, o); } return; } u.think = (u.think || 0) - dt; if (!u.path || u.think <= 0) { u.path = G.path(u, p.x, p.y, r - .05); u.think = .7; if (!u.path.length && !u.path.ok) { u.order = null; return; } } G.walk(u, dt); return;
  }
  if (o.k == 'potion') { const t = G.byId(o.t); if (!t || t.dead || !G.bag[o.item]) { u.order = null; return; } if (dist(u, t) <= REACH) { if (u.act) { u.act = 0; u.order = null; u.animT = V.t; G.take(o.item, 1); const it = R.item(o.item); if (it.heal) R.heal(t, R.roll(it.heal)); if (it.cure) { R.rem(t, it.cure); R.say(`${t.name} feels better`, 'good'); } Sound.play('drink'); } return; } if (!u.path) u.path = G.path(u, t.x, t.y, 1.5); G.walk(u, dt); if (!u.path.length) u.order = null; return; }
  if (o.k == 'use' || o.k == 'talk' || o.k == 'loot') { const t = o.k != 'use' ? G.byId(o.t) : o; if (!t) { u.order = null; return; } const near = o.k == 'talk' ? 2 : 1.75, d = o.k != 'use' ? dist(u, t) : G.gap(u, G.area.things[o.i]); if (d <= near) { u.path = u.order = null; G.face(u, t); if (o.k == 'talk') G.talkTo(t, u); else if (o.k == 'loot') UI.loot(t, u); else G.useThing(o.i, u); return; } if (!u.path) u.path = G.path(u, t.x, t.y, 1.5); if (!u.path.length) { u.order = null; const st = G.st(), blocked = G.things().some(({ t, i }) => t.k == 'trap' && st.spotted[i] && !st.fired[i] && G.gap(u, t) < 8); R.say(`${u.name} cannot get there${blocked ? ' without crossing the trap. Click the trap to disarm it' : ''}`, 'dim'); return; } G.walk(u, dt); if (!u.path?.length) u.path = null; if (++o.n > 900) u.order = null; }
};
G.gap = (u, t) => { const [w, h] = G.size(t); return Math.hypot(u.x - clamp(u.x, t.x + .5, t.x + w - .5), u.y - clamp(u.y, t.y + .5, t.y + h - .5)); };
G.walk = (u, dt) => {
  if (!u.path?.length) return; const sp = (G.combat || u.side == 'foe' ? R.speed(u) / 5 / 3 : 4) * (G.slow[G.idx(u.x, u.y)] ? .6 : 1); if (!sp) return; u.moving = true; const was = { x: u.x, y: u.y };
  const hx = Math.cos(u.ang), hy = Math.sin(u.ang), behind = G.units.some(o => o != u && o.moving && o.side == u.side && dist(o, u) < .75 && (o.x - u.x) * hx + (o.y - u.y) * hy > .25 && Math.cos(o.ang - u.ang) > .3); u.gait = (u.gait ?? 1) + ((behind ? .55 : 1) - (u.gait ?? 1)) * Math.min(1, dt * 6); let left = sp * u.gait * dt; // ease off behind a friend; never push, or a crowd jams const was = { x: u.x, y: u.y };
  while (left > 0 && u.path.length) { const p = u.path[0], d = dist(u, p); u.ang = d > .01 ? Math.atan2(p.y - u.y, p.x - u.x) : u.ang; if (d <= left) { u.x = p.x; u.y = p.y; left -= d; u.path.shift(); } else { u.x += (p.x - u.x) / d * left; u.y += (p.y - u.y) / d * left; left = 0; } }
  if (G.combat && !R.has(u, 'hidden') && !(u.safe > R.now)) for (const e of G.units) if (e.react && !e.order?.moveOnly && G.hostile(u, e) && alive(e) && !R.helpless(e) && !R.has(e, 'turned') && dist(was, e) <= REACH && dist(u, e) > REACH && (e.pc ? e.use != 'ranged' : !e.atks[0].range)) { e.react = 0; R.say(`${e.name} gets an opportunity attack`, 'dim'); G.swing(e, u); if (!alive(u)) return; }
};
G.round = u => { // things that happen at the start of a unit's round
  if (!alive(u)) return; if (G.opt.round && G.combat && u == G.lead()) UI.pause(true, 'A new round'); if (u.spent && R.d(6) >= u.spent) u.spent = 0;
  const sw = u.conds.find(c => c.id == 'spiritweapon'); if (sw) { const t = G.units.filter(t => G.attackable(u, t) && sees(t) && dist(u, t) < 12).sort((a, b) => dist(a, u) - dist(b, u))[0]; if (t && u.bonus) { u.bonus = 0; V.ring(t.x, t.y, .7, '#ffe9a0'); const r = R.strike(u, t, { n: 'the spiritual weapon', hit: sw.hit }, { dist: 5 }); if (r) R.hurt(t, R.roll('1d8', r) + sw.m, 'force', r); } }
  for (const c of G.units) { const g = c.conds.find(k => k.id == 'guardians'); if (g && G.hostile(c, u) && dist(c, u) <= 3 && !u.dead) { const n = R.roll('3d8'); R.hurt(u, R.save(u, 'wis', g.dc) ? n >> 1 : n, 'radiant', { magic: 1 }); V.ring(u.x, u.y, .7, '#ffe9a0'); } }
  for (const z of G.zones) if (alive(u) && Math.hypot(u.x - z.x, u.y - z.y) <= z.r) G.webbed(z, u);
};
G.webbed = (z, u) => { if (R.has(u, 'restrained') || u.side == 'neutral') return; if (!R.save(u, 'dex', z.dc)) R.add(u, 'restrained', 60, { breakdc: z.dc, zone: z.by }); };

/* ---- the world tick ---- */
G.tick = dt => {
  R.now += dt; for (const u of [...G.units]) { G.stepUnit(u, dt); R.expire(u); } G.zones = G.zones.filter(z => z.until > R.now); for (const z of G.zones) for (const u of G.units) { const inn = alive(u) && Math.hypot(u.x - z.x, u.y - z.y) <= z.r; if (inn && !z.in[u.id]) G.webbed(z, u); z.in[u.id] = inn; }
  const L = G.units.filter(alive); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], d = dist(a, b); if (d < .62 && !a.moving && !b.moving) { const k = Math.min(.62 - d, dt * 1.2) * .5, an = d > .01 ? Math.atan2(b.y - a.y, b.x - a.x) : 1; for (const [u, s] of [[a, -1], [b, 1]]) { if (u.side == 'neutral') continue; const x = u.x + Math.cos(an) * k * s, y = u.y + Math.sin(an) * k * s; if (G.free(x, y)) { u.x = x; u.y = y; } } } }
  G.lookT = (G.lookT || 0) - dt; if (G.lookT <= 0) { G.lookT = .1; G.look(); G.watch(); }
};
G.watch = () => { // noticing each other, traps, zones, exits, the start and end of fights
  const st = G.st(), P = G.party.filter(alive); if (!P.length) { if (!G.over && G.party.length) { G.over = true; UI.defeat(); } return; }
  for (const f of G.units) if (f.side == 'foe' && alive(f) && !f.awake) for (const p of P) { const d = dist(f, p); if (d > 9 || !G.los(f, p)) continue; if (R.has(p, 'hidden') && (d > 3 || R.check(p, 'stealth', R.passive(f), { quiet: 1 }))) continue; f.awake = true; for (const g of G.units) if (g.group && g.group == f.group && g.side == 'foe') g.awake = true; break; }
  const was = G.combat; G.combat = G.units.some(f => f.side == 'foe' && alive(f) && f.awake); if (G.combat && !was) { Sound.play('alarm'); R.say('The fight begins. Everyone rolls initiative.', 'cast'); for (const u of G.units) { u.rt = 6; u.act = u.bonus = u.react = 1; u.wait = u.side == 'neutral' ? 0 : (26 - R.d(20) - mod(u.abil.dex)) * .06; } for (const u of G.party) if (!['cast', 'atk'].includes(u.order?.k)) u.order = u.path = null; if (G.opt.start) UI.pause(true, 'A fight begins'); UI.refresh(); }
  if (!G.combat && was) { R.say('The fight is over.', 'good'); Sound.play('calm'); for (const u of G.party) { u.order = u.path = null; if (!u.dead && u.hp <= 0) { u.hp = 1; u.fails = u.wins = 0; R.on('up', u); R.say(`${u.name} comes round`, 'good'); } } UI.refresh(); }
  for (const { t, i } of G.things()) {
    const [w, h] = G.size(t), on = P.find(p => p.x >= t.x && p.y >= t.y && p.x < t.x + w && p.y < t.y + h);
    if (t.k == 'trap' && !st.fired[i]) { if (!st.spotted[i] && P.some(p => G.gap(p, t) < 4 && R.passive(p) >= t.dc && G.los(p, { x: t.x + .5, y: t.y + .5 }))) { st.spotted[i] = 1; G.meshes[i].visible = true; R.say(`You notice a trap: ${t.n || 'something is wrong with the floor'}`, 'good'); for (const p of G.party) p.order = p.path = null; UI.pause(true, 'Trap noticed'); } if (on) G.spring(t, i, P.filter(p => G.gap(p, t) < 1.2)); }
    if (t.k == 'door' && t.secret) G.find(t, i, P);
    if (t.k == 'zone' && on && !(t.once && st.fired[i]) && !(G.combat && t.talk) && Story.test(t.if, G)) { st.fired[i] = 1; if (t.say) { R.say(t.say, 'tale'); UI.say(t.say); } G.effects(t.do); if (t.talk) { for (const p of P) p.order = p.path = null; UI.talk(t.talk, null); } if (G.areaId && G.st() != st) return; }
    if (t.k == 'exit' && on && !G.combat && !G.leaving) { if (!Story.test(t.if, G)) { if (!st.fired[i]) UI.say(t.say || 'You cannot go this way yet.'); st.fired[i] = 1; continue; } if (on.order?.k == 'use' || on.order == null || !on.path?.length) { G.through(t); return; } }
  }
};
G.spring = (t, i, who) => { G.st().fired[i] = 1; if (G.meshes[i]) G.meshes[i].visible = false; R.say(`${t.n || 'A trap'} goes off`, 'bad'); Sound.play('boom'); const n = R.roll(t.dmg || '2d6'); for (const u of who) R.hurt(u, R.save(u, t.save || 'dex', t.dc || 12, { poison: t.dt == 'poison' }) ? n >> 1 : n, t.dt || 'piercing'); };
G.useThing = (i, u) => {
  const t = G.area.things[i], st = G.st(), best = sk => G.party.filter(alive).sort((a, b) => R.skill(b, sk) - R.skill(a, sk))[0], tools = p => p.cls == 'rogue' || G.bag.tools; if (!Story.test(t.if, G) && t.k != 'exit') { if (t.say) UI.say(t.say); return; }
  const unlock = () => { if (!t.lock || st.open[i]) return true; if (t.key && G.bag[t.key]) { R.say(`The ${R.item(t.key).n.toLowerCase()} turns`, 'good'); return true; } const p = tools(u) ? u : G.party.find(p => alive(p) && tools(p)); if (p && !st['try' + i + p.level] && dist(p, u) < 8) { st['try' + i + p.level] = 1; if (R.check(p, 'tools', t.lock)) { Sound.play('click'); return true; } R.say('The lock will not give. Try strength, a key, or come back after gaining a level.', 'dim'); return false; } const m = best('athletics'); if (!st['force' + i + m.level]) { st['force' + i + m.level] = 1; if (R.check(m, 'athletics', t.lock + 3)) { R.say(`${m.name} breaks it open`, 'good'); Sound.play('boom'); return true; } } else R.say('It is locked, and you have tried everything you can for now.', 'dim'); return false; };
  if (t.k == 'chest') { if (st.open[i]) { UI.say('It is empty.'); return; } if (t.trap && !st.fired[i]) { const r = G.party.find(p => alive(p) && p.cls == 'rogue') || u; if (R.passive(r) >= t.trap.dc - 2 && R.check(r, 'tools', t.trap.dc)) { R.say(`${r.name} finds and disarms a trap`, 'good'); st.fired[i] = 1; } else G.spring({ ...t.trap, n: 'A trap on the lid' }, i, [u]); if (!alive(u)) return; } if (!unlock()) return; st.open[i] = 1; G.meshes[i].children[1].rotation.x = -1.1; Sound.play('coin'); G.loot(t); }
  else if (t.k == 'door') { if (st.open[i]) return; if (!unlock()) return; st.open[i] = 1; G.meshes[i].visible = false; G.solids(); G.look(); Sound.play('door'); G.effects(t.do); }
  else if (t.k == 'trap') { if (st.fired[i]) return; const p = tools(u) ? u : G.party.find(p => alive(p) && tools(p)) || u; if (R.check(p, 'tools', t.dc)) { st.fired[i] = 1; G.meshes[i].visible = false; R.say(`${p.name} disarms the trap`, 'good'); G.xp(25); } else G.spring(t, i, [p]); }
  else if (t.k == 'prop') { if (t.look) UI.say(t.look); if (!st.fired[i]) { st.fired[i] = 1; G.effects(t.do); } if (t.talk) UI.talk(t.talk, null); }
  else if (t.k == 'exit') { if (G.combat) { UI.say('Not while there is a fight on.'); return; } if (Story.test(t.if, G)) G.through(t); else UI.say(t.say || 'You cannot go this way yet.'); }
};
G.loot = t => { const got = []; for (const s of t.items || []) { const [id, n] = String(s).split('*'); G.put(id, +(n || 1)); got.push((n > 1 ? n + ' × ' : '') + R.item(id).n); } if (t.gold) { G.gold += t.gold; got.push(t.gold + ' gold'); } UI.say(got.length ? 'You find: ' + got.join(', ') + '.' : 'It is empty.'); R.say('Found ' + (got.join(', ') || 'nothing'), 'good'); UI.refresh(); };
G.put = (id, n = 1) => { G.bag[id] = (G.bag[id] || 0) + n; }; G.take = (id, n = 1) => { G.bag[id] = (G.bag[id] || 0) - n; if (G.bag[id] <= 0) { const more = -G.bag[id]; delete G.bag[id]; if (more) for (const u of G.party) for (const k in u.eq) if (u.eq[k] == id) { u.eq[k] = null; return; } } };
G.xp = n => { if (!n) return; for (const u of G.party) if (!u.dead) { const c = R.canLevel(u); u.xp += n; if (!c && R.canLevel(u)) { R.say(`${u.name} can gain a level`, 'good'); Sound.play('level'); } } R.say(`Each of you gains ${n} experience`, 'dim'); };

/* ---- what conversations and triggers can do ---- */
G.talkTo = (t, u) => { if (G.combat) { R.say('There is no time to talk.', 'dim'); return; } const p = G.adv.people[t.person]; G.face(t, u); if (p?.talk) UI.talk(p.talk, t); else UI.say(`${t.name} has nothing to say.`); };
G.effects = (s, unit) => {
  const who = id => G.party.find(u => u.person == id) || (G.swap && G.whois(id)) || G.units.find(u => u.person == id && !u.dead);
  for (const [k, x, n] of Story.effects(s)) {
    if (k == 'set') G.flags[x] = 1; if (k == 'clear') delete G.flags[x]; if (k == 'give') { G.put(x, n); R.say(`You receive ${R.item(x).n}${n > 1 ? ' × ' + n : ''}`, 'good'); } if (k == 'take') G.take(x, n); if (k == 'gold') { G.gold = Math.max(0, G.gold + n); R.say(`${n < 0 ? 'You pay' : 'You receive'} ${Math.abs(n)} gold`, 'good'); } if (k == 'xp') G.xp(n);
    if (k == 'quest') { G.quests[x] = n; R.say(`Journal: ${G.adv.quests[x]?.name || x}`, 'cast'); Sound.play('page'); } if (k == 'like') { G.likes[x] = (G.likes[x] || 0) + n; if (who(x) && G.party.includes(who(x))) R.say(`${who(x).name} ${n > 0 ? 'approves' : 'disapproves'}`, n > 0 ? 'good' : 'bad'); }
    if (k == 'join') { let u = who(x); if (!u) { u = G.person(x); G.units.push(u); const p = G.around(G.lead().x, G.lead().y, 2)[1]; u.x = p.x; u.y = p.y; } if (G.party.includes(u)) continue; if (G.party.length >= 6) { if (!G.camp) { UI.say('Your party is full. Six is the limit.'); continue; } u.home = { mark: G.camp.mark, person: x }; u.side = 'party'; u.order = u.path = null; u.conds = []; for (const k of ['person', 'thing', 'group']) delete u[k]; G.units = G.units.filter(q => q != u); G.drop(u); G.camp.rest.push(u); UI.later = () => UI.say(`There are six of you already. ${u.name} will wait for you at the Crossways.`); continue; } u.side = 'party'; u.order = null; u.joined = 1; G.party.push(u); G.sel = G.party.map(p => p.id); while (u.level < G.party[0].level) { u.xp = Math.max(u.xp, SRD.XP[u.level + 1]); R.levelUp(u, true); } u.xp = Math.max(u.xp, G.party[0].xp); R.say(`${u.name} joins you`, 'good'); Sound.play('level'); }
    if (k == 'leave') { const u = who(x); if (u) { u.side = 'neutral'; u.order = u.path = null; G.party = G.party.filter(p => p != u); G.sel = G.sel.filter(i => i != u.id); R.say(`${u.name} leaves the party`, 'bad'); } } if (k == 'fight') { const u = who(x); if (u) G.fight(u); } if (k == 'hurt') { const u = G.lead(); if (u) { const k2 = Math.min(n, u.hp - 1); if (k2 > 0) R.hurt(u, k2, 'fire'); } } if (k == 'remove') { for (const w of Object.values(G.world)) if (w != G.st()) w.units = (w.units || []).filter(q => q.person != x); const u = who(x); if (u) { G.party = G.party.filter(p => p != u); G.units = G.units.filter(p => p != u); G.drop(u); } }
    if (k == 'spawn') { const w = G.st(); G.area.things.forEach((t, i) => { if (t.group == x && !w.made[i]) { const u = G.make(t, i, w); w.units = w.units.filter(q => q != u); if (u) { u.awake = true; u.side = 'foe'; G.units.push(u); V.burst(u.x, u.y, .8, '#8fe0d0'); } } }); }
    if (k == 'go') { const [a, X, Y] = x.split('/'); G.enter(a, +X, +Y); } if (k == 'heal') for (const u of G.party) if (!u.dead) { u.hp = R.maxhp(u); } if (k == 'rest') G.rest(true); if (k == 'shop' && unit) UI.later = () => UI.shop(unit); if (k == 'part') G.part(x); if (k == 'road' && G.camp) UI.later = () => G.depart(); if (k == 'end') G.finish(x);
  } UI.refresh();
};
G.finish = x => { const e = G.adv.endings?.[x] || { title: 'The end', text: '' }; G.over = true; UI.later = null; G.endName = e.title; G.endId = x; UI.ending(e); };
G.drop = u => { const f = V.figs.get(u.id); if (f) { V.scene.remove(f.root); V.figs.delete(u.id); } };
G.safe = () => G.area.mood == 'indoors' || G.area.safe || G.things().some(({ t }) => t.k == 'prop' && ['campfire', 'hearth', 'bed'].includes(t.p) && Math.hypot(t.x - G.lead().x, t.y - G.lead().y) < 6);
/* what happens in the adventure while the party sleeps */
G.dawn = () => { G.nights = (G.nights || 0) + 1; for (const q of G.adv.nights || []) if (+q.n == G.nights && !G.over && Story.test(q.if, G)) { if (q.say) { R.say(q.say, 'tale'); (G.news ||= []).push(q.say); } G.effects(q.do); } };
G.tell = () => { const n = G.news; G.news = null; if (n?.length && !G.over) UI.show(`<h2>In the night</h2><div class="prose">${n.map(t => `<p>${em(t)}</p>`).join('')}</div><button class="go" data-do="close">Go on</button>`); };
G.rest = long => { if (G.combat) return UI.say('Not while there is a fight on.'); if (!long && G.rests >= 2) return UI.say('Two short rests is the most you can take before a long one.'); if (long) { G.rests = 0; for (const u of G.party) R.longRest(u); R.now += 28800; } else { G.rests++; for (const u of G.party) R.shortRest(u); R.now += 3600; } for (const u of G.units) R.expire(u); R.say(long ? 'You rest for eight hours. Wounds, spells and abilities are restored.' : 'You rest for an hour, binding wounds.', 'good'); UI.fade(long ? 'Eight hours later' : 'An hour later'); if (long) G.dawn(); UI.refresh(); G.save('auto'); G.tell(); };

/* ---- rules events, made visible ---- */
R.say = (text, kind) => { G.log.push([text, kind]); if (G.log.length > 150) G.log.shift(); UI.logged = true; };
R.on = (e, u, d) => {
  if (!G.on || u.x == null) return; if (e == 'hurt') { UI.float(u, d.amt, u.side == 'party' ? 'bad' : 'hit'); if (d.amt) { for (let i = 0; i < 5; i++) V.spark(u.x, .8, u.y, { fire: '#ff7a2a', cold: '#9fe4ff', radiant: '#ffe9a0', necrotic: '#7dbf6a', poison: '#9ccf4a', lightning: '#bfe0ff', thunder: '#cfe6ff', force: '#c9a4ff' }[d.dt] || '#c23a30', .3, .6); Sound.play('hit'); } if (u.side == 'foe' && !u.awake) { u.awake = true; for (const g of G.units) if (g.group && g.group == u.group) g.awake = true; } }
  if (e == 'hurt') { G.nerve(u); if (u.side == 'party' && G.opt.hurt && u.hp > 0 && u.hp < u.maxhp / 3 && u.hp + d.amt >= u.maxhp / 3) UI.pause(true, `${u.name} is badly hurt`); } if (e == 'miss') UI.float(u, 'miss', 'dim'); if (e == 'heal') { UI.float(u, '+' + d, 'good'); V.ring(u.x, u.y, .8, '#ffe9a0'); Sound.play('magic'); } if (e == 'cond' && SRD.CONDS[d][1]) UI.float(u, SRD.CONDS[d][0], 'dim'); if (e == 'down' && G.opt.down) UI.pause(true, `${u.name} is down`);
  if (e == 'die') { if (G.opt.kill && u.side == 'foe' && G.combat && G.party.some(p => p.order?.t == u.id)) UI.pause(true, `${u.name} is dead`); Sound.play('die'); u.order = u.path = null; if (u.side == 'foe') { const n = G.party.filter(p => !p.dead).length || 1; if (u.xpv) G.xp(Math.floor(u.xpv / n)); const p = G.adv.people[u.person]; u.loot ||= G.leave(u); if (p?.dies) G.effects(p.dies); } UI.refresh(); }
  if (e == 'push') { const a = Math.atan2(u.y - d.by.y, u.x - d.by.x); for (let i = 0; i < d.ft / 5 * 4; i++) { const x = u.x + Math.cos(a) * .25, y = u.y + Math.sin(a) * .25; if (!G.free(x, y)) break; u.x = x; u.y = y; } u.path = null; }
  if (e == 'unconc') { for (const t of G.units) if (d.ids.includes(t.id)) { const s = SRD.SPELLS[d.spell]; R.rem(t, s.cond); } G.zones = G.zones.filter(z => z.by != u.id); for (const t of G.units) t.conds = t.conds.filter(c => c.zone != u.id); }
};

/* ---- saving ---- */
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
G.save = slot => { if (G.camp && atMap()) return G.saveMap(slot); if (!G.on || G.over || (G.combat && slot != 'force')) return false; G.st().units = G.units.filter(u => !G.party.includes(u)); const s = { v: 1, adv: G.adv, when: Date.now(), now: R.now, seed: R.seed, cam: [V.focus.x, V.focus.z] }; for (const k of ['party', 'flags', 'quests', 'bag', 'gold', 'likes', 'world', 'areaId', 'rests', 'nights', 'opt', 'log']) s[k] = G[k]; if (G.camp) { s.camp = G.camp; s.rise = G.rise; } return store.set('barrow-save-' + G.slot(slot), s); };
G.load = slot => { const s = typeof slot == 'string' ? store.get('barrow-save-' + slot) : slot; if (!s) return false; if (s.map) return G.loadMap(s); G.camp = s.camp || null; G.rise = s.rise || 0; R.carry = G.camp?.items || {}; document.body.dataset.s = 'play'; G.areaId = null; for (const k of ['adv', 'party', 'flags', 'quests', 'bag', 'gold', 'likes', 'world', 'rests', 'log']) G[k] = s[k]; G.nights = s.nights || 0; Object.assign(G.opt, s.opt); G.units = []; G.setDiff(G.opt.diff); R.custom = G.adv; R.now = s.now; R.seed = s.seed; V.frame(); G.over = false; G.on = true; const pos = G.party.map(u => [u.x, u.y]); R.bumpUid([...(G.camp ? everyone() : []), ...G.party, ...Object.values(G.world).flatMap(w => w.units)]); G.sel = G.party.filter(u => !u.dead).map(u => u.id); G.enter(s.areaId, Math.floor(pos[0][0]), Math.floor(pos[0][1]), true); G.party.forEach((u, i) => { [u.x, u.y] = pos[i]; u.busy = 0; if (!G.free(u.x, u.y)) { const p = G.clear(u.x, u.y); if (p) { u.x = p.x; u.y = p.y; } } }); G.look(); V.fog(G.vis, 0, true); UI.refresh(); return true; };

/* ---- drawing a frame ---- */
G.draw = (dt, real) => {
  const sel = new Set(G.sel); for (const u of G.units) { const f = V.unit(u), see = u.side == 'party' || sees(u); f.root.visible = see; if (!see) continue; f.root.position.set(u.x, 0, u.y); let d = -u.ang + Math.PI / 2 - f.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); if (!f.quad || !u.dead) f.g.rotation.y += d * Math.min(1, real * 12); V.pose(f, { walk: u.moving && !G.paused ? 1 : 0, act: V.t - (u.animT ?? -9), cast: u.animC, pose: alive(u) ? null : 'down' }, V.t); if (G.paused && u.moving) f.parts.legs?.forEach(l => l.rotation.x *= .9);
    const tgt = G.sel.some(i => G.byId(i)?.order?.t == u.id); V.ringOf(f, u.dead ? (G.rich(u) ? '#e8c35a' : null) : sel.has(u.id) ? '#8dff9a' : u.side == 'party' ? '#3f8f58' : u.side == 'foe' ? (tgt || G.hover == u ? '#ff6a58' : '#b5362c') : G.hover == u ? '#bff4ff' : '#4f9fb5', u.size || 1); f.g.traverse(o => { if (o.material?.transparent != null && u.side == 'party') { const hid = R.has(u, 'hidden'); if (f.hid != hid) o.castShadow = !hid; } }); f.hid = R.has(u, 'hidden'); f.root.scale.setScalar(1); }
  const g = V.webs ||= new Map(); for (const z of G.zones) if (!g.has(z)) { const m = new THREE.Group(); for (let i = 0; i < 26; i++) { const a = hash(i, 1) * TAU, r = z.r * hash(i, 2); m.add(box(.015, .015, 1.4, mat('#e6e6da', { transparent: true, opacity: .7 }), Math.cos(a) * r, .1 + .4 * hash(i, 3), Math.sin(a) * r, hash(i, 4) - .5, hash(i, 5) * 6)); } m.position.set(z.x, 0, z.y); V.scene.add(m); g.set(z, m); } for (const [z, m] of g) if (!G.zones.includes(z)) { V.scene.remove(m); g.delete(z); }
  V.fog(G.vis, real); if (G.shake > 0) { G.shake -= real; V.focus.x += (Math.random() - .5) * G.shake * .25; V.focus.z += (Math.random() - .5) * G.shake * .25; }
};
