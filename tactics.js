/* How everyone decides what to do: difficulty, companions' tactics, and monsters' minds. Loaded after game.js. */
const DIFF = { // hurt: damage your party takes. hit: bonus to enemy attack rolls. hp: enemy hit points. dull: enemies only ever go for the nearest
  story: { n: 'Story', d: 'You take half damage, and enemies are simple-minded.', hurt: .5, hit: -1, hp: 1, dull: 1 }, core: { n: 'Core rules', d: 'The rules as written.', hurt: 1, hit: 0, hp: 1 }, hard: { n: 'Hard', d: 'Enemies have half as many hit points again, hit more often and do a quarter more damage.', hurt: 1.25, hit: 2, hp: 1.5 }, brutal: { n: 'Brutal', d: 'Enemies have double hit points, hit far more often and do half as much damage again. Expect to lose people.', hurt: 1.5, hit: 4, hp: 2 } };
G.setDiff = k => { G.opt.diff = k in DIFF ? k : 'core'; const D = DIFF[G.opt.diff], up = G.rise || 0; /* on a journey, enemies keep up with a party above the adventure's level */ R.diff = { ...D, hp: D.hp * (1 + .35 * up), hit: D.hit + up, hurt: D.hurt * (1 + .2 * up) }; for (const u of [...G.units, ...Object.values(G.world).flatMap(w => w.units || [])]) G.toughen(u); };
G.toughen = u => { if (!u.mon || u.dead) return; const was = u.hpk || 1, now = R.diff?.hp || 1; if (was == now) return; u.hpk = now; u.hp = Math.max(1, Math.round(u.hp * now / was)); u.maxhp = Math.round(u.maxhp * now / was); };

/* The encounter difficulty from the SRD-era budget: 0 trivial, 1 easy, 2 medium, 3 hard, 4 deadly */
const BUDGET = [0, [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100]];
G.threat = (foes, party) => { if (!foes.length || !party.length) return 0; const n = foes.length, steps = [1, 1.5, 2, 2.5, 3, 4]; let i = n < 2 ? 0 : n < 3 ? 1 : n < 7 ? 2 : n < 11 ? 3 : n < 15 ? 4 : 5; if (party.length < 3) i = Math.min(5, i + 1); if (party.length > 5) i = Math.max(0, i - 1); const xp = foes.reduce((s, f) => s + (f.xpv || 0), 0) * steps[i]; return [0, 1, 2, 3].filter(k => xp >= party.reduce((s, u) => s + BUDGET[u.level][k], 0)).length; };

/* ---- tactics for player characters ---- */
const STYLES = { charge: ['Attack the nearest', 'Goes for whatever is closest.'], assist: ['Help the leader', 'Attacks whatever the first member of the party is attacking.'], guard: ['Protect the others', 'Goes for enemies who are beside your weakest companion.'], shoot: ['Keep back', 'Uses a bow or cantrip, and steps away from anyone who comes close.'], hold: ['Hold this spot', 'Attacks only what is already in range.'], none: ['Wait for orders', 'Does nothing unless told.'] };
const MAGIC = { free: ['Freely', 'Casts whenever it would help.'], big: ['In hard fights', 'Saves spells and once-a-rest abilities for dangerous enemies.'], none: ['Never', 'Cantrips only.'] };
G.plan = u => u.plan ||= { style: { fighter: 'guard', rogue: 'assist', cleric: 'charge', wizard: 'shoot' }[u.cls] || 'charge', magic: 'big', heal: 50, potion: true };
G.foesOf = u => G.units.filter(t => G.attackable(u, t) && (u.side != 'party' || (t.awake && sees(t))) && !R.has(t, 'hidden'));
G.byDist = (u, l) => l.slice().sort((a, b) => dist(a, u) - dist(b, u));
G.blast = (u, k, foes) => { // the best place to put an area spell, or null if it would catch too many friends
  const s = SRD.SPELLS[k], spare = u.cls == 'wizard' && s.dmg && s.save ? 1 + s.lv : 0; let best = null; for (const f of foes) { if (s.range && dist(u, f) > s.range / 5) continue; if (!G.los(u, f)) continue; const hit = G.inArea(s, u, f.x, f.y).filter(alive), bad = hit.filter(t => !G.hostile(u, t)), good = hit.filter(t => G.hostile(u, t) && !(s.pool && (t.kind == 'undead' || t.hp > 26))).length; if (bad.length > spare || (bad.includes(u) && s.dmg)) continue; if (good > (best?.n || 0)) best = { n: good, x: f.x, y: f.y }; } return best;
};
G.script = (u, dt) => {
  u.itch = (u.itch ?? .5) - dt; if (u.itch > 0 || u.busy) return; u.itch = .3; const P = G.plan(u), foes = G.byDist(u, G.foesOf(u)), mates = G.units.filter(t => t.side == u.side && !t.dead && t.pc), enemy = u.side == 'foe', big = enemy || P.magic == 'free' || (P.magic == 'big' && G.threat(foes, mates) >= 3), can = k => R.spells(u).includes(k) && R.canCast(u, k), cast = (k, t) => { u.order = { k: 'cast', sp: k, ...(t.id ? { t: t.id } : { x: t.x, y: t.y }) }; u.auto = true; u.path = null; return true; }, feat = k => { R.feature(u, k, G.units.filter(t => dist(t, u) <= 6)); V.ring(u.x, u.y, k == 'turn' ? 6 : 1.2, '#ffe9a0', .9); u.animT = V.t; u.animC = true; };
  // somebody is down, or badly hurt
  if (P.heal && P.style != 'none') {
    const near = G.byDist(u, mates), fallen = near.find(t => t.hp <= 0 && !t.stable) || near.find(t => t.hp <= 0), hurt = near.filter(t => t.hp > 0 && t.hp < R.maxhp(t) * P.heal / 100).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0], t = fallen || hurt;
    if (t && !mates.some(m => m != u && m.order?.k == 'cast' && m.order.t == t.id)) { if (near.filter(q => q.hp < R.maxhp(q) * .5 && dist(q, u) < 11).length > 2 && can('massheal')) return cast('massheal', t); if (can('healingword') && dist(t, u) < 14) return cast('healingword', t); if (can('curewounds') && dist(t, u) < (fallen ? 9 : 5)) return cast('curewounds', t); }
    if (!enemy && P.potion && u.act) { const it = G.bag.potion ? 'potion' : G.bag.potion2 ? 'potion2' : null, w = fallen && dist(fallen, u) < 5 && !mates.some(m => m != u && ['potion', 'cast'].includes(m.order?.k) && m.order.t == fallen.id) ? fallen : u.hp < u.maxhp * .25 ? u : null; if (it && w) { u.order = { k: 'potion', item: it, t: w.id }; u.auto = true; return; } }
  }
  if (!foes.length || P.style == 'none') return; const near = foes[0], tough = foes.slice().sort((a, b) => b.hp - a.hp)[0];
  if (u.cls == 'fighter' && u.bonus && !u.used.secondwind && u.hp < u.maxhp * .5) feat('secondwind'); if (big && u.cls == 'fighter' && u.level > 1 && !u.used.surge && !u.act && !u.sw && dist(u, near) <= G.range(u) && tough.hp > 12) feat('surge');
  if (big) {
    if (u.cls == 'cleric') { const un = foes.filter(f => f.kind == 'undead' && dist(f, u) < 6 && !R.has(f, 'turned')).length; if (un > 1 && u.act && u.level > 1 && !u.used.channel) return feat('turn'); if (u.act && u.level > 1 && !u.used.channel && mates.filter(m => m.hp < m.maxhp * .35 && dist(m, u) < 6).length > 1) return feat('preserve'); if (can('spiritualweapon') && !R.has(u, 'spiritweapon') && dist(u, near) < 11) return cast('spiritualweapon', near); if (!u.conc && can('spiritguardians') && foes.filter(f => dist(f, u) < 4).length > 1) return cast('spiritguardians', u); if (!u.conc && can('bless') && foes.length > 1 && mates.length > 1) return cast('bless', G.byDist(u, mates.filter(alive)).find(m => m.cls != 'cleric') || u); if (can('guidingbolt') && tough.hp > 12 && dist(u, tough) < 12 && R.slot(u, 1) == 1) return cast('guidingbolt', tough); }
    if (u.cls == 'wizard') { for (const [k, n] of [['fireball', 3], ['shatter', 3], ['burninghands', 2], ['web', 3], ['sleep', 2]]) { if (!can(k) || (k == 'web' && u.conc)) continue; const b = G.blast(u, k, k == 'burninghands' ? foes.filter(f => dist(f, u) < 2.8) : foes); if (b && b.n >= n) return cast(k, b); } if (can('scorchingray') && tough.hp > 12 && dist(u, near) > REACH) return cast('scorchingray', tough); if (can('magicmissile') && near.hp > 4) return cast('magicmissile', foes.find(f => f.hp <= 10) || near); }
  }
  // whom to hit
  if (P.style == 'shoot') { if (u.cls == 'cleric' || u.cls == 'wizard') u.use = 'spell'; else if (u.eq.ranged) u.use = 'ranged'; if (!u.act && dist(u, near) < 3.5 && dist(u, near) > REACH && G.back(u, foes)) return; }
  let t = near; if (P.style == 'assist') { const L = mates[0] == u ? mates[1] : mates[0], k = L && G.byId(L.order?.t); if (k && foes.includes(k)) t = k; } if (P.style == 'guard') { const weak = mates.filter(m => m != u).sort((a, b) => (a.hp + R.ac(a) * 2) - (b.hp + R.ac(b) * 2))[0], k = weak && foes.find(f => dist(f, weak) < 2.5); if (k && dist(u, k) < 9 && !(dist(u, near) <= REACH && dist(k, u) > REACH)) t = k; }
  if (P.style == 'hold' ? foes.some(f => dist(u, f) <= G.range(u) && (t = f)) : dist(u, t) <= (G.range(u) > 2 ? 12 : 9) || (!R.has(t, 'fleeing') && mates.some(m => m != u && alive(m) && dist(m, t) < 4))) { // go and help, however far
    u.order = { k: 'atk', t: t.id, until: R.now + 2 }; u.auto = true; }
};
/* Step back to open ground that still has a clear shot. True if there was somewhere to go */
G.back = (u, foes) => { let b = null, bs = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = { x: u.x + Math.cos(a) * 2.6, y: u.y + Math.sin(a) * 2.6 }; if (!G.free(p.x, p.y) || !G.los(u, p) || !G.los(p, foes[0])) continue; const m = Math.min(...foes.map(f => dist(f, p))), s = Math.min(m, 6) - (G.slow[G.idx(p.x, p.y)] ? 1 : 0); if (m > dist(u, foes[0]) + .6 && s > bs) { bs = s; b = p; } } if (b) { u.order = { k: 'move', x: b.x, y: b.y }; u.auto = true; u.path = null; } return !!b; };

/* ---- monsters ---- */
G.clever = u => !R.diff?.dull && (u.abil.int >= 8 || u.pack);
G.pickFoe = (u, foes) => {
  const wits = G.clever(u), held = foes.some(f => dist(u, f) <= REACH && !R.helpless(f)), guard = wits && G.units.filter(a => a != u && a.side == u.side && alive(a) && a.spells && Object.keys(a.spells).length); let best = null, bs = 1e9;
  const bow = /bow/.test(u.look.gear || ''); for (const f of foes) { const d = dist(u, f); let s = d * (!wits ? 1 : bow ? .25 : .7); if (d <= REACH) s -= 1; if (u.focus == f.id) s -= .8; if (wits) { // roughly, rounds needed to bring this one down, plus the walk
      const helpless = R.helpless(f), a = (bow && u.atks.find(k => k.range)) || u.atks[0], odds = helpless ? .97 : clamp((21 + a.hit - R.ac(f)) / 20, .05, .95), blow = R.avg(a.dmg || '1') * u.multi * (helpless && !bow ? 2 : 1), gang = 1 + G.units.filter(q => q != u && q.side == u.side && q.focus == f.id && alive(q) && dist(q, f) < (/bow/.test(q.look.gear || '') ? 9 : 3)).length;
      s = Math.min(8, f.hp / (odds * blow * gang)) + Math.max(0, d - REACH) * (bow ? .05 : .9) + (held && d > REACH && !bow && !u.slip ? 2.5 : 0) - (f.conc ? 1.5 : 0) - (u.focus == f.id ? .7 : 0); for (const c of guard) if (dist(c, f) < 2.5) s -= 1;
    } if (s < bs) { bs = s; best = f; } } u.focus = best?.id; return best;
};
G.mind = (u, dt) => {
  if (u.act) u.slipped = false; if (!u.awake) return; if (u.pc) return G.script(u, dt); const foes = G.byDist(u, G.units.filter(t => G.hostile(u, t) && alive(t) && !R.has(t, 'hidden'))); if (!foes.length) return; const T = G.pickFoe(u, foes), d = dist(u, T), near = dist(u, foes[0]);
  if (u.spells?.holdperson > 0 && u.act && !u.conc) { const h = foes.filter(f => f.kind == 'humanoid' && dist(u, f) < 7.5 && !R.helpless(f) && G.los(u, f)).sort((a, b) => R.saveBonus(a, 'wis') - R.saveBonus(b, 'wis') || b.hp - a.hp)[0]; if (h) { u.order = { k: 'cast', sp: 'holdperson', t: h.id }; return; } } if (u.spells?.inflictwounds > 0 && u.act && d <= REACH) { u.order = { k: 'cast', sp: 'inflictwounds', t: T.id }; return; }
  const sp = u.atks.find(a => a.recharge); if (sp && !u.spent && u.act) { const f = foes.find(f => dist(u, f) > REACH && dist(u, f) <= G.range(u, sp) && G.los(u, f) && !R.has(f, sp.cond)); if (f) { u.order = { k: 'atk', t: f.id, atk: sp }; return; } }
  if (u.slip && !u.act && !R.has(u, 'restrained') && !u.slipped && near <= REACH && G.clever(u)) { u.slipped = true; u.safe = R.now + 2.5; if (G.back(u, foes)) return; } // goblins dart away after striking
  const shot = u.atks.find(a => a.range && !a.recharge), bow = shot && /bow/.test(u.look.gear || ''); if (bow && !u.act && near < 3 && near > REACH && G.clever({ ...u, abil: { int: u.abil.int + 2 } }) && G.back(u, foes)) return;
  u.order = { k: 'atk', t: T.id, atk: shot && d > REACH && (bow || d > 5) ? shot : u.atks.find(a => !a.range) || u.atks[0], until: R.now + 1.5 };
};
/* Living things may lose their nerve, once, when nearly dead */
G.nerve = u => { if (u.side != 'foe' || u.pc || u.person || u.nerve || !alive(u) || u.hp > u.maxhp / 4 || !['humanoid', 'beast'].includes(u.kind)) return; u.nerve = 1; if (!R.save(u, 'wis', 11, { fear: 1 })) { u.sw = 0; u.order = u.path = null; R.add(u, 'fleeing', 12); } };
G.setDiff('core');
