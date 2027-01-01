/* The rules engine: dice, characters, attacks, saves, damage, spells, rests. No drawing and no map in here, so it can be tested alone.
   R.say(html-free text, kind) reports every roll; R.on(event, unit, data) tells the game when something visible happens. */
const R = { now: 0, seed: 1, custom: {}, say() { }, on() { } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sgn = n => (n < 0 ? '-' : '+') + Math.abs(n), mod = s => Math.floor((s - 10) / 2);
R.rnd = () => { let t = R.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
R.d = n => 1 + Math.floor(R.rnd() * n);
R.parse = s => { const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(s).replace(/\s/g, '')); return m ? [+m[1], +m[2], +(m[3] || 0)] : [0, 0, +s || 0]; };
R.roll = (s, o = {}) => { const [n, d, b] = R.parse(s); let t = b; for (let i = 0; i < n * (o.crit ? 2 : 1); i++) { let r = R.d(d); if (o.great && r < 3) r = R.d(d); t += r; } return Math.max(0, t); };
R.avg = s => { const [n, d, b] = R.parse(s); return Math.floor(n * (d + 1) / 2 + b); };
R.item = id => {
  if (!id) return null; const made = /^(worn|fine)_(.+)$/.exec(id); if (made && !R.custom.items?.[id]) { const b = R.item(made[2]); return made[1] == 'worn' ? { ...b, id, base: b.base || b.id, n: 'Worn ' + b.n.toLowerCase(), value: Math.max(2, Math.round(b.value / 5)) } : { ...b, id, base: b.base || b.id, n: b.n + ' +1', bonus: (b.bonus || 0) + 1, value: b.value + 400 }; }
  const c = R.custom.items?.[id] || R.carry?.[id]; if (!c) return SRD.ITEMS[id] ? { id, ...SRD.ITEMS[id] } : { id, n: id, type: 'misc', value: 0 };
  return { type: 'misc', value: 0, ...(SRD.ITEMS[c.base] || {}), ...c, n: c.name || c.n || SRD.ITEMS[c.base]?.n || id, id };
};
R.monster = id => { const c = R.custom.monsters?.[id]; return c ? { ...(SRD.MONSTERS[c.base] || SRD.MONSTERS.commoner), ...c, n: c.name || SRD.MONSTERS[c.base]?.n } : SRD.MONSTERS[id]; };

/* ---- characters ---- */
let uid = 1; R.uid = () => 'u' + uid++; R.bumpUid = us => { for (const u of us) { const n = +String(u.id).slice(1); if (n >= uid) uid = n + 1; } };
const base = () => ({ id: R.uid(), conds: [], act: 1, bonus: 1, react: 1, rt: 6, slots: [], used: {}, thp: 0 });
R.makeChar = o => {
  const race = SRD.RACES[o.race || 'human'], cls = SRD.CLASSES[o.cls || 'fighter'], abil = {};
  for (const a in SRD.ABIL) abil[a] = (o.abil || cls.array)[a] + (race.plus[a] || 0);
  const u = { ...base(), name: o.name || 'Nobody', pc: true, race: o.race || 'human', cls: o.cls || 'fighter', kind: 'humanoid', side: 'party', abil, level: 0, xp: 0, hp: 0, maxhp: 0, look: o.look || {}, style: o.style || (o.cls == 'fighter' ? 'defence' : null), speed: race.speed,
    skills: [...new Set([...(race.skills || []), ...(o.skills || cls.skills.slice(0, cls.pick))])], expert: o.cls == 'rogue' ? ['stealth', 'tools'] : [], prepared: null, eq: { ...cls.kit, ...(o.eq || {}) }, use: 'main', pending: 0 };
  for (let i = 0; i < (o.level || 1); i++) R.levelUp(u, true);
  u.xp = SRD.XP[u.level]; R.longRest(u); return u;
};
R.levelUp = (u, auto) => {
  const c = SRD.CLASSES[u.cls]; u.level++; const g = Math.max(1, (u.level == 1 ? c.hd : c.hd / 2 + 1) + mod(u.abil.con)) + (SRD.RACES[u.race].tough || 0);
  u.maxhp += g; u.hp += g; u.hd = (u.hd || 0) + 1;
  if (u.level == 4) { if (auto) R.improve(u, c.main, c.main); else u.pending = 2; }
  if (c.cast) { const s = SRD.SLOTS[u.level]; u.slots = s.map((n, i) => (u.slots[i] || 0) + n - (SRD.SLOTS[u.level - 1][i] || 0)); u.prepared = R.autoPrepare(u); }
};
R.improve = (u, ...ab) => { for (const a of ab) if (u.abil[a] < 20) { if (u.drained) u.abil0[a]++; const was = mod(u.abil.con); u.abil[a]++; if (a == 'con' && mod(u.abil.con) > was) { u.maxhp += u.level; u.hp += u.level; } } u.pending = 0; };
R.canLevel = u => u.pc && u.level < 5 && u.xp >= SRD.XP[u.level + 1];
R.prof = u => u.pc ? 2 + Math.floor((u.level - 1) / 4) : u.prof || 2;
R.maxSlots = u => u.pc && SRD.CLASSES[u.cls].cast ? SRD.SLOTS[u.level] : [];
R.classSpells = u => Object.keys(SRD.SPELLS).filter(k => SRD.SPELLS[k].cls.split(' ').includes(u.cls) && SRD.SPELLS[k].lv <= R.maxSlots(u).length);
R.prepLimit = u => u.level + Math.max(1, mod(u.abil[SRD.CLASSES[u.cls].cast]));
const DOMAIN = ['bless', 'curewounds', 'lesserrestoration', 'spiritualweapon', 'revivify']; // Life domain: always ready, not counted
R.free = (u, k) => SRD.SPELLS[k].lv == 0 || (u.cls == 'cleric' && DOMAIN.includes(k));
R.autoPrepare = u => {
  const want = u.cls == 'cleric' ? ['healingword', 'guidingbolt', 'spiritguardians', 'massheal', 'holdperson', 'aid', 'shieldfaith', 'inflictwounds'] : ['fireball', 'magicmissile', 'sleep', 'shield', 'scorchingray', 'burninghands', 'web', 'mistystep', 'shatter', 'magearmour', 'thunderwave', 'lightningbolt', 'holdperson'];
  const ok = R.classSpells(u); return want.filter(k => ok.includes(k) && !R.free(u, k)).slice(0, R.prepLimit(u));
};
R.spells = u => u.pc ? (SRD.CLASSES[u.cls].cast ? R.classSpells(u).filter(k => R.free(u, k) || u.prepared.includes(k)) : []) : Object.keys(u.spells || {}).filter(k => u.spells[k] > 0);
R.makeMonster = (id, o = {}) => {
  const m = R.monster(id) || SRD.MONSTERS.commoner, hp = R.avg(m.hp);
  return { ...base(), name: o.name || m.n, mon: id, kind: m.kind, side: o.side || 'foe', abil: { ...m.abil }, level: 1, hp, maxhp: hp, speed: m.speed, ac0: m.ac, atks: m.atks, multi: m.multi, spells: { ...m.spells }, xpv: m.xp ?? SRD.CRXP[m.cr] ?? 0, look: { body: m.look, gear: m.gear, wear: m.wear, shield: m.shield, hood: m.hood, ...m.tint, ...o.look }, prof: Math.max(2, 2 + Math.floor(((+m.cr || 0) - 1) / 4)),
    pack: m.pack, slip: m.slip, fortitude: m.fortitude, regen: m.regen, vuln: m.vuln || [], resist: m.resist || [], immune: m.immune || [], noc: m.noc || [], dc: m.dc, sp: m.sp, size: m.size || 1 };
};

/* ---- derived numbers ---- */
R.has = (u, c) => u.conds.some(k => k.id == c);
R.down = u => u.hp <= 0; R.helpless = u => u.hp <= 0 || R.has(u, 'paralysed') || R.has(u, 'asleep');
R.weapon = u => {
  if (!u.pc) return null; const w = R.item(u.eq[u.use == 'spell' ? 'main' : u.use]) || (u.use == 'ranged' ? R.item(u.eq.main) : null);
  return w && w.type == 'weapon' ? w : { n: 'Fists', type: 'weapon', dmg: '1', dt: 'bludgeoning', p: 'simple' };
};
R.is = (w, p) => (w.p || '').split(' ').includes(p);
R.canUse = (u, it) => {
  const c = SRD.CLASSES[u.cls]; if (!c) return false;
  if (it.type == 'armour') return c.armour >= it.wt; if (it.type == 'shield') return !!c.shield;
  if (it.type == 'weapon') return !!(c.martial || (R.is(it, 'simple') && !c.noSimple) || c.weapons?.includes(it.base || it.id)); if (it.type == 'scroll') return (SRD.SPELLS[it.spell]?.cls || '').split(' ').includes(u.cls); return true;
};
R.two = u => { const w = R.item(u.eq.main); return w && R.is(w, 'two'); };
R.gear = (u, k) => u.pc ? Object.values(u.eq).reduce((s, id) => s + ((id && ['ring', 'cloak'].includes(R.item(id).type) && R.item(id)[k]) || 0), 0) : 0;
R.ac = u => {
  let ac; const dx = mod(u.abil.dex);
  if (u.pc) {
    const a = R.item(u.eq.armour); ac = a ? a.ac + (a.bonus || 0) + (a.wt == 1 ? dx : a.wt == 2 ? Math.min(2, dx) : 0) : (R.has(u, 'magearmour') ? 13 : 10) + dx;
    const s = R.item(u.eq.off); if (s?.type == 'shield' && !(u.use == 'ranged' && u.eq.ranged)) ac += s.ac + (s.bonus || 0);
    if (a && u.style == 'defence') ac++; ac += R.gear(u, 'ac');
  } else ac = u.ac0;
  return ac + (R.has(u, 'shielded') ? 5 : 0) + (R.has(u, 'faith') ? 2 : 0);
};
R.skill = (u, sk) => { const a = sk == 'tools' ? 'dex' : SRD.SKILLS[sk] || sk, p = R.prof(u); return mod(u.abil[a] ?? 10) + (u.expert?.includes(sk) ? 2 * p : u.skills?.includes(sk) ? p : 0); };
R.passive = u => 10 + R.skill(u, 'perception');
R.saveBonus = (u, a) => mod(u.abil[a]) + (u.pc && SRD.CLASSES[u.cls].saves.includes(a) ? R.prof(u) : 0) + R.gear(u, 'save');
R.spellMod = u => u.pc ? mod(u.abil[SRD.CLASSES[u.cls].cast || 'int']) : u.sp || 3;
R.dc = u => u.pc ? 8 + R.prof(u) + R.spellMod(u) : u.dc || 11;
R.speed = u => {
  if (R.helpless(u) || R.has(u, 'restrained')) return 0; let s = u.speed; const a = u.pc && R.item(u.eq.armour); if (a?.str > u.abil.str && u.race != 'hilldwarf') s -= 10;
  if (R.has(u, 'slowed')) s -= 10; if (R.has(u, 'prone')) s /= 2; if (R.has(u, 'dash')) s *= 2; return Math.max(5, s);
};
R.toHit = (u, w) => {
  const s = mod(u.abil.str), d = mod(u.abil.dex), m = w.range ? d : R.is(w, 'finesse') ? Math.max(s, d) : s;
  return { m, hit: m + (R.canUse(u, w) ? R.prof(u) : 0) + (w.bonus || 0) + (w.range && u.style == 'archery' ? 2 : 0) };
};

/* ---- d20 rolls ---- */
R.d20 = (u, adv, dis) => {
  const one = () => { let r = R.d(20); if (r == 1 && u.pc && SRD.RACES[u.race].lucky) r = R.d(20); return r; };
  const a = one(); if (!!adv == !!dis) return { r: a, t: '' }; const b = one(); return adv ? { r: Math.max(a, b), t: ' (advantage)' } : { r: Math.min(a, b), t: ' (disadvantage)' };
};
const bless = u => R.has(u, 'blessed') ? R.d(4) : 0;
R.save = (u, a, dc, o = {}) => {
  if ((a == 'str' || a == 'dex') && R.helpless(u)) { R.say(`${u.name} is helpless and fails the ${SRD.ABIL[a]} save`, 'dim'); return false; }
  const rc = u.pc ? SRD.RACES[u.race] : {}, q = R.d20(u, (o.poison && rc.poison) || (o.fear && rc.brave), a == 'dex' && R.has(u, 'restrained')), tot = q.r + R.saveBonus(u, a) + bless(u), ok = tot >= dc;
  R.say(`${u.name} ${ok ? 'makes' : 'fails'} a ${SRD.ABIL[a]} save: ${tot} against ${dc}${q.t}`, 'dim'); return ok;
};
R.check = (u, sk, dc, o = {}) => {
  const a = u.pc && R.item(u.eq.armour), q = R.d20(u, o.adv, (sk == 'stealth' && a?.loud) || R.has(u, 'poisoned')), tot = q.r + R.skill(u, sk);
  if (!o.quiet) R.say(`${u.name} ${tot >= dc ? 'passes' : 'fails'} a ${sk == 'tools' ? "thieves' tools" : SRD.ABIL[sk] || sk[0].toUpperCase() + sk.slice(1)} check: ${tot} against ${dc}${q.t}`, tot >= dc ? 'good' : 'bad'); return tot >= dc;
};

/* ---- conditions ---- */
R.add = (u, id, dur, x = {}) => {
  if (u.noc?.includes(id)) { R.say(`${u.name} cannot be ${SRD.CONDS[id][0].toLowerCase()}`, 'dim'); return false; }
  u.conds = u.conds.filter(c => c.id != id); u.conds.push({ id, until: R.now + dur, ...x }); if (id != 'hidden' && id != 'dash') R.say(`${u.name}: ${SRD.CONDS[id][0].toLowerCase()}`, SRD.CONDS[id][1] ? 'bad' : 'good');
  if (['paralysed', 'asleep'].includes(id)) R.unconc(u); R.on('cond', u, id); return true;
};
R.rem = (u, id) => { u.conds = u.conds.filter(c => c.id != id); };
R.unconc = u => { if (!u.conc) return; const c = u.conc; u.conc = null; R.say(`${u.name} stops concentrating on ${SRD.SPELLS[c.spell].n}`, 'dim'); R.on('unconc', u, c); };
R.concentrate = (u, spell, ids, dur) => { R.unconc(u); u.conc = { spell, ids, until: R.now + dur }; };

/* ---- damage, healing, death ---- */
R.hurt = (u, amt, dt, o = {}) => {
  if (u.dead) return 0; const phys = ['bludgeoning', 'piercing', 'slashing'].includes(dt);
  if (u.immune?.includes(dt)) { R.say(`${u.name} is immune to ${dt}`, 'dim'); return 0; }
  if ((u.resist?.includes(dt) && !(phys && o.magic)) || (dt == 'poison' && u.pc && SRD.RACES[u.race].poison)) amt = Math.floor(amt / 2);
  if (u.vuln?.includes(dt)) amt *= 2;
  if (u.side == 'party' && amt && R.diff && R.diff.hurt != 1) amt = Math.max(1, Math.floor(amt * R.diff.hurt));
  if (o.unc && amt) amt = Math.floor(amt / 2);
  const was = u.hp; let left = amt; if (u.thp) { const t = Math.min(u.thp, left); u.thp -= t; left -= t; }
  u.hp -= left; R.rem(u, 'asleep'); if (dt == 'fire' || dt == 'acid') u.burnt = R.now;
  R.say(`${u.name} takes ${amt} ${dt} damage`, u.side == 'party' ? 'bad' : 'hit'); R.on('hurt', u, { amt, dt });
  if (u.hp <= 0) {
    if (u.fortitude && dt != 'radiant' && !o.crit && R.save(u, 'con', 5 + amt)) { u.hp = 1; R.say(`${u.name} refuses to stay down`, 'bad'); return amt; }
    if (u.pc) {
      if (was <= 0) { u.fails = (u.fails || 0) + (o.crit ? 2 : 1); u.stable = false; u.hp = 0; if (u.fails >= 3) R.die(u); }
      else if (-u.hp >= u.maxhp) R.die(u);
      else if (SRD.RACES[u.race].relentless && !u.used.relentless) { u.used.relentless = 1; u.hp = 1; R.say(`${u.name} will not fall`, 'good'); }
      else { u.hp = 0; u.fails = u.wins = 0; u.stable = false; R.unconc(u); R.rem(u, 'hidden'); R.say(`${u.name} is dying`, 'bad'); R.on('down', u); }
    } else R.die(u);
  } else if (u.conc && amt && !R.save(u, 'con', Math.max(10, Math.floor(amt / 2)))) R.unconc(u);
  return amt;
};
R.die = u => { u.hp = 0; u.dead = true; u.conds = []; R.unconc(u); R.say(`${u.name} ${u.kind == 'undead' ? 'is destroyed' : 'dies'}`, u.side == 'party' ? 'bad' : 'good'); R.on('die', u); };
R.heal = (u, n) => {
  if (u.dead || u.kind == 'undead' || u.kind == 'construct') return 0; const was = u.hp; u.hp = Math.min(R.maxhp(u), u.hp + n); if (was <= 0 && u.hp > 0) { u.fails = u.wins = 0; u.stable = false; R.add(u, 'prone', 2); R.on('up', u); }
  R.say(`${u.name} regains ${u.hp - was} hit points`, 'good'); R.on('heal', u, u.hp - was); return u.hp - was;
};
R.maxhp = u => u.maxhp + (u.aid || 0);
R.deathSave = u => {
  const r = R.d(20); if (r == 20) { R.say(`${u.name} rolls a natural 20 and gets up`, 'good'); R.heal(u, 1); return; }
  if (r >= 10) u.wins++; else u.fails += r == 1 ? 2 : 1; R.say(`${u.name} death save: ${r}. ${u.wins} passed, ${Math.min(3, u.fails)} failed`, r >= 10 ? 'dim' : 'bad');
  if (u.fails >= 3) R.die(u); else if (u.wins >= 3) { u.stable = true; R.say(`${u.name} is stable`, 'good'); }
};

/* ---- attacks. ctx: {dist (ft), near (an enemy of the attacker is beside it), flank (an ally of the attacker is beside the target)} ---- */
R.edge = (a, t, ctx, ranged) => {
  const close = ctx.dist <= 7.5, adv = [], dis = [];
  if (R.has(a, 'hidden')) adv.push('hidden'); if (R.has(t, 'guided')) adv.push('guiding bolt'); if (R.helpless(t)) adv.push('helpless'); if (R.has(t, 'restrained')) adv.push('restrained');
  if (R.has(t, 'prone')) (close ? adv : dis).push('prone'); if (a.pack && ctx.flank) adv.push('pack tactics');
  if (R.has(a, 'poisoned')) dis.push('poisoned'); if (R.has(a, 'restrained')) dis.push('restrained'); if (R.has(a, 'prone')) dis.push('prone'); if (R.has(a, 'frightened')) dis.push('frightened'); if (R.has(t, 'hidden')) dis.push('unseen target');
  if (ranged && ctx.near) dis.push('enemy too close'); return { adv: adv.length > 0, dis: dis.length > 0, why: adv.concat(dis).join(', ') };
};
R.strike = (a, t, atk, ctx) => { // atk: {n, hit, dmg, dt, range, crit, magic, spell}. Returns null on a miss, or {crit}
  const e = R.edge(a, t, ctx, atk.range > 5), q = R.d20(a, e.adv, e.dis); R.rem(t, 'guided'); R.rem(a, 'hidden');
  const tot = q.r + atk.hit + bless(a) + (a.side == 'foe' ? R.diff?.hit || 0 : 0); let ac = R.ac(t), hit = q.r == 20 || (q.r != 1 && tot >= ac);
  if (hit && q.r != 20 && t.react && !R.helpless(t) && t.pc && R.spells(t).includes('shield') && tot < ac + 5 && R.slot(t, 1)) { R.spend(t, R.slot(t, 1)); t.react = 0; R.add(t, 'shielded', 6); ac += 5; hit = false; }
  const crit = hit && (q.r >= (atk.crit || 20) || (ctx.dist <= 7.5 && R.helpless(t)));
  R.say(`${a.name} attacks ${t.name} with ${atk.n}: ${tot} against AC ${ac}, ${crit ? 'critical hit' : hit ? 'hit' : 'miss'}${q.t && ` (${q.t.trim().slice(1, -1)}: ${e.why})`}`, hit ? (a.side == 'party' ? 'hit' : 'bad') : 'dim');
  if (!hit) { R.on('miss', t); return null; } return { crit, adv: e.adv && !e.dis, dis: e.dis && !e.adv };
};
const uncanny = t => t.pc && t.cls == 'rogue' && t.level >= 5 && t.react && !R.helpless(t) ? (t.react = 0, R.say(`${t.name} rolls with the blow`, 'good'), true) : false;
R.attack = (a, t, ctx, o = {}) => { // one weapon swing. o.off = off-hand, o.atk = a monster's attack
  if (a.pc) {
    const w = o.off ? R.item(a.eq.off) : R.weapon(a), { m, hit } = R.toHit(a, w), two = R.is(w, 'two') || (R.is(w, 'versatile') && !a.eq.off), r = R.strike(a, t, { n: w.n, hit, range: w.range, crit: a.cls == 'fighter' && a.level >= 3 ? 19 : 20 }, ctx); if (!r) return false;
    let dice = w.dmg; if (R.is(w, 'versatile') && !a.eq.off) dice = dice.replace('d8', 'd10').replace('d6', 'd8');
    let n = R.roll(dice, { crit: r.crit, great: two && !w.range && a.style == 'great' }) + (o.off ? Math.min(0, m) : m) + (w.bonus || 0);
    if (a.style == 'duelling' && !w.range && !two) n += 2; if (r.crit && !w.range && SRD.RACES[a.race].savage) n += R.d(R.parse(w.dmg)[1]);
    if (a.cls == 'rogue' && !a.sneaked && (w.range || R.is(w, 'finesse')) && !r.dis && (r.adv || ctx.flank)) { const s = R.roll(Math.ceil(a.level / 2) + 'd6', { crit: r.crit }); a.sneaked = true; n += s; R.say(`Sneak attack for ${s}`, 'good'); }
    R.hurt(t, Math.max(0, n), w.dt, { crit: r.crit, magic: w.bonus || w.magic, unc: uncanny(t) });
    if (w.extra && !t.dead) { const [d, ty] = w.extra.split(' '); R.hurt(t, R.roll(d, r), ty || 'force', { crit: r.crit }); } return true;
  }
  const k = o.atk || a.atks[0], r = R.strike(a, t, k, ctx); if (!r) return false;
  if (k.dmg) R.hurt(t, R.roll(k.dmg, r), k.dt, { crit: r.crit, unc: uncanny(t) });
  if (t.dead || t.hp <= 0) return true;
  if (k.drain) { if (!t.drained) t.abil0 = { ...t.abil }; t.abil[k.drain] = Math.max(1, t.abil[k.drain] - R.d(4)); t.drained = true; R.say(`${t.name} feels weaker: ${SRD.ABIL[k.drain]} ${t.abil[k.drain]}`, 'bad'); if (t.abil[k.drain] <= 1) R.die(t); }
  if (k.save || k.cond) {
    if (k.elf && t.pc && SRD.RACES[t.race].fey) return true; const ok = k.save && R.save(t, ...k.save, { poison: k.edt == 'poison' });
    if (k.extra) { const x = R.roll(k.extra, r); R.hurt(t, ok ? (k.half ? Math.floor(x / 2) : 0) : x, k.edt); }
    if (k.cond && !ok && !t.dead) R.add(t, k.cond, k.dur || 6, { again: k.again && k.save, breakdc: k.breakdc });
  }
  return true;
};
R.swings = u => u.pc ? (u.cls == 'fighter' && u.level >= 5 && !R.is(R.weapon(u), 'loading') ? 2 : 1) : u.multi;

/* ---- spells ---- */
R.slot = (u, lv) => { if (!lv) return 0; for (let i = lv; i <= u.slots.length; i++) if (u.slots[i - 1] > 0) return i; return null; };
R.spend = (u, i) => { if (i) u.slots[i - 1]--; };
R.canCast = (u, k, scroll) => { const s = SRD.SPELLS[k]; if (s.reaction || R.helpless(u) || R.has(u, 'turned') || R.has(u, 'fleeing')) return false; if (s.time == 'b' ? !u.bonus : !u.act) return false; return scroll || !s.lv || (u.pc ? R.slot(u, s.lv) != null : u.spells[k] > 0); };
/* targets: units hit. ctx(t) gives the attack ctx for a target. The game picks who is in the area. */
R.cast = (u, k, targets, ctx, o = {}) => {
  const s = SRD.SPELLS[k]; let lv = s.lv; if (s.time == 'b') u.bonus = 0; else u.act = 0;
  if (!o.scroll && s.lv) { if (u.pc) { lv = R.slot(u, s.lv); R.spend(u, lv); } else u.spells[k]--; }
  const over = lv - s.lv, m = R.spellMod(u), dc = o.scroll ? Math.max(15, R.dc(u)) : R.dc(u), hit = u.pc ? R.prof(u) + m : (u.sp || 3), cant = !s.lv && u.level >= 5; R.rem(u, 'hidden');
  R.say(`${u.name} casts ${s.n}${over > 0 ? ` with a level ${lv} slot` : ''}${o.scroll ? ' from a scroll' : ''}`, 'cast');
  const dice = c => R.roll(s.dmg, { crit: c || cant }) + (s.up ? Array.from({ length: over }).reduce(n => n + R.roll(s.up, { crit: c }), 0) : 0) + (s.addmod ? m : 0);
  const keep = [];
  if (s.pool) {
    let pool = R.roll(s.pool); for (let i = 0; i < over; i++) pool += R.roll(s.up); R.say(`Sleep affects ${pool} hit points of creatures`, 'dim');
    for (const t of targets.filter(t => t.hp > 0).sort((a, b) => a.hp - b.hp)) { if (t.kind == 'undead' || t.kind == 'construct' || (t.pc && SRD.RACES[t.race].fey)) continue; if (t.hp > pool) break; pool -= t.hp; R.add(t, 'asleep', s.dur); }
  } else if (s.darts) { for (let i = 0; i < s.darts + over; i++) { const live = targets.filter(t => !t.dead); if (live.length) R.hurt(live[i % live.length], R.roll(s.dmg), s.dt); } }
  else if (s.atk) for (let i = 0; i < (s.rays ? s.rays + over : 1); i++) {
    const t = targets[0]; if (!t || t.dead) break; const r = R.strike(u, t, { n: s.n, hit, range: s.range }, ctx(t)); if (!r) continue;
    R.hurt(t, dice(r.crit), s.dt, { crit: r.crit, magic: 1, unc: uncanny(t) }); if (s.cond && !s.onself && !t.dead) R.add(t, s.cond, s.dur);
  } else if (s.heal) for (const t of targets) R.heal(t, R.roll(s.heal) + Array.from({ length: over }).reduce(n => n + R.roll(s.up), 0) + m + (u.cls == 'cleric' ? 2 + lv : 0));
  else if (s.aid) for (const t of targets) { t.aid = s.aid * (over + 1); R.heal(t, t.aid); }
  else if (s.cure) for (const t of targets) { for (const c of s.cure.split(' ')) R.rem(t, c); R.say(`${t.name} recovers`, 'good'); }
  else if (k == 'revivify') for (const t of targets) { t.dead = false; t.hp = 1; t.fails = t.wins = 0; R.say(`${t.name} draws breath`, 'good'); R.on('up', t); }
  else if (s.save && !s.zone) {
    const full = s.dmg ? dice() : 0; let spare = u.cls == 'wizard' && u.level >= 2 && s.dmg ? 1 + lv : 0;
    for (const t of targets) {
      if (s.kind && t.kind != s.kind) { R.say(`${s.n} only works on ${s.kind}s`, 'dim'); continue; }
      if (spare && t.side == u.side && t != u) { spare--; R.say(`${u.name} sculpts the spell around ${t.name}`, 'dim'); continue; }
      const ok = R.save(t, s.save, dc); if (s.dmg) R.hurt(t, ok ? (s.half ? Math.floor(full / 2) : 0) : full, s.dt, { magic: 1 });
      if (!ok && s.push && !t.dead) R.on('push', t, { by: u, ft: s.push }); if (!ok && s.cond && !t.dead && R.add(t, s.cond, s.dur, { again: s.again && [s.save, dc] })) keep.push(t.id);
    }
  } else if (s.cond) for (const t of s.target == 'self' ? [u] : targets) if (R.add(t, s.cond, s.dur, { dc, by: u.id })) keep.push(t.id);
  if (s.onself) R.add(u, s.cond, s.dur, { m, hit });
  if (s.conc) { if (!s.zone && !keep.length) return; R.concentrate(u, k, keep, s.dur); }
};

/* ---- class features ---- */
R.features = u => {
  const f = []; if (!u.pc) return f;
  if (u.cls == 'fighter') { f.push(['secondwind', 'Second wind', 'Bonus action: heal 1d10 + level. Once per short rest.', !u.used.secondwind && u.bonus]); if (u.level >= 2) f.push(['surge', 'Action surge', 'Take another action right now. Once per short rest.', !u.used.surge && !u.act]); }
  if (u.cls == 'rogue') { f.push(['hide', 'Hide', 'Stealth against what enemies notice. Attacks from hiding have advantage.', u.level >= 2 ? u.bonus : u.act]); if (u.level >= 2) f.push(['dash', 'Cunning dash', 'Bonus action: double speed this round.', u.bonus]); }
  if (u.cls == 'cleric' && u.level >= 2) { f.push(['turn', 'Turn undead', 'Undead within 30 ft make a Wisdom save or flee for a minute. Channel divinity, once per short rest.', !u.used.channel && u.act]); f.push(['preserve', 'Preserve life', 'Share 5 × level healing among allies below half health within 30 ft. Channel divinity, once per short rest.', !u.used.channel && u.act]); }
  return f;
};
R.feature = (u, k, near) => { // near: units within 30 ft
  if (k == 'secondwind') { u.used.secondwind = 1; u.bonus = 0; R.heal(u, R.d(10) + u.level); }
  if (k == 'surge') { u.used.surge = 1; u.act = 1; R.say(`${u.name} surges into action`, 'good'); }
  if (k == 'dash') { u.bonus = 0; R.add(u, 'dash', 6); }
  if (k == 'turn') { u.used.channel = 1; u.act = 0; R.say(`${u.name} raises a holy symbol`, 'cast'); for (const t of near) if (t.kind == 'undead' && t.side == 'foe' && !R.down(t) && !R.save(t, 'wis', R.dc(u))) { if (u.level >= 5 && t.xpv <= 100) R.die(t); else R.add(t, 'turned', 60, { by: u.id }); } }
  if (k == 'preserve') { u.used.channel = 1; u.act = 0; let pool = 5 * u.level; for (const t of near.filter(t => t.side == u.side && !t.dead).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)) { const n = Math.min(pool, Math.floor(R.maxhp(t) / 2) - t.hp); if (n > 0) { pool -= n; R.heal(t, n); } } }
};

/* ---- time ---- */
R.newRound = u => { // the start of this unit's turn, every 6 seconds
  u.act = u.bonus = u.react = 1; u.sneaked = false; if (u.dead) return; if (u.hp <= 0) { if (u.pc && !u.stable) R.deathSave(u); return; }
  if (u.regen && !(R.now - (u.burnt ?? -99) < 6) && u.hp < u.maxhp) R.heal(u, u.regen);
  for (const c of [...u.conds]) {
    if (c.again && R.save(u, ...c.again)) { R.rem(u, c.id); R.say(`${u.name} shakes it off`, 'good'); }
    else if (c.breakdc && u.act) { u.act = 0; if (R.check(u, 'str', c.breakdc)) R.rem(u, c.id); }
  }
};
R.expire = u => { const n = u.conds.length; u.conds = u.conds.filter(c => c.until > R.now); if (u.conc && u.conc.until <= R.now) R.unconc(u); return n != u.conds.length; };
R.undrain = u => { if (u.drained) { u.drained = false; Object.assign(u.abil, u.abil0); } };
R.shortRest = u => {
  if (u.dead) return; R.undrain(u); u.used = { relentless: u.used.relentless, arcane: u.used.arcane }; if (u.hp <= 0) { u.hp = 1; }
  while (u.hd > 0 && u.hp < R.maxhp(u) - 3) { u.hd--; u.hp = Math.min(R.maxhp(u), u.hp + Math.max(1, R.d(SRD.CLASSES[u.cls].hd) + mod(u.abil.con))); }
  if (u.cls == 'wizard' && !u.used.arcane) { let n = Math.ceil(u.level / 2); const mx = R.maxSlots(u); for (let i = mx.length; i > 0; i--) while (n >= i && u.slots[i - 1] < mx[i - 1]) { u.slots[i - 1]++; n -= i; u.used.arcane = 1; } }
};
R.longRest = u => {
  if (u.dead) return; u.aid = 0; u.hp = u.maxhp; u.thp = 0; const spent = u.level - u.hd; u.hd = Math.min(u.level, u.hd + Math.max(1, Math.floor(u.level / 2))); if (spent < 0) u.hd = u.level; u.used = {}; u.slots = [...R.maxSlots(u)]; u.conds = []; u.conc = null; u.fails = u.wins = 0;
  R.undrain(u);
};
if (typeof module !== 'undefined') module.exports = R;
