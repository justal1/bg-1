/* jsc srd.js rules.js story.js test/rules_test.js */
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; print('FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: got ${a.toFixed(3)}, expected ${b.toFixed(3)}`);
const flat = { dist: 5, near: true, flank: false }, N = 20000, rate = f => { let k = 0; for (let i = 0; i < N; i++) k += f() ? 1 : 0; return k / N; }, mean = f => { let k = 0; for (let i = 0; i < N; i++) k += f(); return k / N; };
const mk = (cls, level, x) => R.makeChar({ name: cls, cls, level, race: 'human', ...x });
// characters
let f = mk('fighter', 1); ok(f.maxhp == 12, 'fighter level 1 hp ' + f.maxhp); ok(R.ac(f) == 19, 'chain, shield, defence: ' + R.ac(f)); ok(R.toHit(f, R.weapon(f)).hit == 5, 'str 16 prof 2');
f = mk('fighter', 5); ok(f.maxhp == 12 + 4 * 8, 'fighter 5 hp ' + f.maxhp); ok(R.swings(f) == 2, 'extra attack'); ok(f.abil.str == 18, 'level 4 improvement'); f.use = 'ranged'; ok(R.swings(f) == 1, 'crossbow loading'); ok(R.prof(f) == 3, 'proficiency 3 at 5');
let w = mk('wizard', 5); ok(w.slots.join() == '4,3,2', 'slots'); ok(R.dc(w) == 8 + 3 + 4, 'wizard dc ' + R.dc(w)); ok(R.prepLimit(w) == 9 && w.prepared.length == 9, 'prepared'); ok(R.ac(w) == 12, 'unarmoured ac'); R.add(w, 'magearmour', 100); ok(R.ac(w) == 15, 'mage armour');
let r = mk('rogue', 3); ok(R.skill(r, 'stealth') == 3 + 4, 'expertise'); ok(R.skill(mk('rogue', 3, { race: 'halfling' }), 'stealth') == 7, 'halfling dex 17');
let c = mk('cleric', 3, { race: 'hilldwarf' }); ok(c.maxhp == 8 + 2 + 1 + 2 * (5 + 2 + 1), 'dwarf cleric hp ' + c.maxhp);
// hit chances: +5 against AC 13 hits on 8+, 65 %
const sk = () => R.makeMonster('skeleton'); f = mk('fighter', 1); f.style = null;
near(rate(() => R.strike(f, sk(), { n: 'x', hit: 5 }, flat)), .65, .012, 'hit chance'); near(rate(() => { const t = sk(); R.add(t, 'restrained', 9); return R.strike(f, t, { n: 'x', hit: 5 }, flat); }), 1 - .35 ** 2, .012, 'advantage');
near(rate(() => R.strike(f, sk(), { n: 'x', hit: 5, range: 80 }, flat)), .65 ** 2, .012, 'shooting beside an enemy'); near(rate(() => R.strike(f, sk(), { n: 'x', hit: 5 }, flat)?.crit), .05, .006, 'crit'); near(rate(() => { const t = sk(); t.hp = 5; R.add(t, 'asleep', 9); return R.strike(f, t, { n: 'x', hit: 5 }, flat)?.crit; }), 1 - .35 ** 2, .012, 'helpless crits');
near(rate(() => R.d20({ pc: 1, race: 'halfling' }).r == 1), 1 / 400, .002, 'lucky');
// damage: resist, vulnerable, sneak attack once a round, versatile, fireball
let t = sk(); ok(R.hurt(t, 5, 'bludgeoning') == 10, 'vulnerable'); t = R.makeMonster('wight'); ok(R.hurt(t, 9, 'slashing') == 4 && R.hurt(t, 9, 'slashing', { magic: 1 }) == 9, 'resist and magic'); ok(R.hurt(sk(), 9, 'poison') == 0, 'immune');
near(mean(() => { r.sneaked = false; const t = R.makeMonster('ogre'); t.hp = t.maxhp = 999; t.ac0 = -50; R.attack(r, t, { ...flat, flank: true }); return 999 - t.hp; }), (3.5 + 3 + 7) * .95 + .05 * (3.5 + 7), .25, 'shortsword, sneak attack, crits');
near(mean(() => { const u = mk('wizard', 5), t = R.makeMonster('ogre'); t.hp = 999; R.cast(u, 'fireball', [t], () => flat); return 999 - t.hp; }), 28 * (1 - .5 * (1 - (15 + 1 - 1) / 20)), .6, 'fireball, half on save');
near(mean(() => { const u = mk('cleric', 3), t = mk('fighter', 5); t.hp = 1; R.cast(u, 'curewounds', [t], () => flat); return t.hp - 1; }), 4.5 + 3 + 3, .2, 'cure wounds with Disciple of Life');
// sculpt spells, concentration, slots, shield
{ const u = mk('wizard', 5), a = mk('fighter', 5), t = R.makeMonster('ogre'); R.cast(u, 'fireball', [a, t], () => flat); ok(a.hp == a.maxhp && t.hp < t.maxhp, 'sculpt spells'); ok(u.slots[2] == 1 && u.act == 0, 'slot and action spent'); ok(!R.canCast(u, 'fireball'), 'no second action'); }
{ const u = mk('cleric', 5), a = mk('fighter', 5); R.cast(u, 'bless', [a], () => flat); ok(R.has(a, 'blessed') && u.conc.spell == 'bless', 'bless'); let ended = null; R.on = (e, x, d) => { if (e == 'unconc') ended = d.spell; }; u.act = 1; R.cast(u, 'spiritguardians', [], () => flat); ok(ended == 'bless' && u.conc.spell == 'spiritguardians', 'one concentration'); R.on = () => { }; }
near(rate(() => { const u = mk('wizard', 3), g = R.makeMonster('orc'); return R.strike(g, u, { n: 'x', hit: 5 }, flat); }), .45, .012, 'the shield spell stops hits it can (AC 12 to 17)');
{ const u = mk('wizard', 5), z = [R.makeMonster('rat'), sk(), R.makeMonster('ogre')]; R.cast(u, 'sleep', z, () => flat); ok(R.has(z[0], 'asleep') && !R.has(z[1], 'asleep') && !R.has(z[2], 'asleep'), 'sleep: weakest first, not undead'); R.hurt(z[0], 1, 'fire'); ok(!R.has(z[0], 'asleep'), 'damage wakes'); }
// dying: about 59.5 % recover or stabilise unaided
near(rate(() => { const u = mk('fighter', 1); R.hurt(u, u.hp, 'fire'); while (!u.dead && !u.stable && u.hp <= 0) R.newRound(u); return !u.dead; }), .595, .012, 'death saves'); { const u = mk('fighter', 1); R.hurt(u, 40, 'fire'); ok(u.dead, 'massive damage'); }
{ const u = mk('fighter', 1, { race: 'halforc' }); R.hurt(u, u.hp, 'fire'); ok(u.hp == 1, 'relentless endurance'); }
{ const u = mk('wizard', 5); u.slots = [0, 0, 0]; R.shortRest(u); ok(u.slots.join() == '0,0,1', 'arcane recovery ' + u.slots); R.longRest(u); ok(u.slots.join() == '4,3,2', 'long rest'); u.xp = 6499; ok(!R.canLevel(u), 'cap'); }
{ const u = mk('fighter', 3), s = R.makeMonster('shadow'); s.atks[0].hit = 99; while (!R.attack(s, u, flat)); const low = u.abil.str; R.shortRest(u); ok(low < 16 && u.abil.str == 16, 'strength drain returns after a rest'); s.atks[0].hit = 4; }
// story language
const G = { flags: { a: 1 }, quests: { q: 'two' }, bag: { potion: 2 }, gold: 30, likes: { w: 2 }, party: [f], killed: g => g == 'x' }; for (const [s, v] of [['a', 1], ['!a', 0], ['a, gold>=30', 1], ['gold>30', 0], ['item:potion', 1], ['quest:q=two', 1], ['quest:z', 0], ['liked:w>=2', 1], ['class:fighter,!class:rogue', 1], ['killed:x', 1], ['item:longsword', 1], ['', 1]]) ok(Story.test(s, G) == !!v, 'condition ' + s);
ok(JSON.stringify(Story.effects('give:potion*2, like:w-1, quest:q=done, gold:-5')) == '[["give","potion",2],["like","w",-1],["quest","q","done"],["gold","",-5]]', 'effects'); ok(!Story.check(Story.blank()).length, 'blank adventure is clean: ' + JSON.stringify(Story.check(Story.blank())));
for (const k in SRD.CLASSES) for (const e in SRD.CLASSES[k].kit) ok(R.canUse(mk(k, 1), R.item(SRD.CLASSES[k].kit[e])), k + ' can use ' + e);
print(`${n - bad} of ${n} passed`);
