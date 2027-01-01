/* What the fallen leave behind: what they fought with, some coin, and now and then something better. Bodies keep it until you take it.
   An adventure can set a monster's or person's own "loot" (["potion", "gem*2"]) and "purse" (gold); those are always there. */
const LUCK = { small: ['potion', 'potion', 'antitoxin', 'garnet', 'garnet', 'scrollsleep', 'scrollbless', 'dagger'], good: ['potion2', 'potion', 'potion', 'pearl', 'scrollweb', 'scrollshatter', 'scrollbless', 'garnet*3'], deep: ['potion2', 'potion2', 'pearl', 'pearl*2', 'scrollfireball', 'scrollrevivify', 'scrollshatter'] };
G.cr = u => { const c = R.monster(u.mon)?.cr ?? 0, [a, b] = String(c).split('/'); return b ? a / b : +c; };
/* A captain or a named villain, rather than one of a crowd */
G.boss = u => { const p = G.adv.people[u.person]; return !u.pc && (p ? G.cr(u) >= 3 || (!!G.adv.monsters?.[u.mon] && !G.units.some(q => q != u && q.mon == u.mon && q.name == u.name)) : G.cr(u) >= 3 && !G.units.some(q => q != u && q.mon == u.mon)); };
/* Something somebody in the party would be glad of: a +1 version of what they use, or a charm */
G.prize = () => {
  const wants = []; for (const u of G.party) for (const s of ['main', 'ranged', 'armour', 'off']) { const it = R.item(u.eq?.[s]); if (it && !it.bonus && SRD.ITEMS[it.base || it.id] && ['weapon', 'armour', 'shield'].includes(it.type)) { const id = 'fine_' + (it.base || it.id).replace(/^worn_/, ''); if (!G.bag[id] && !G.party.some(p => Object.values(p.eq).includes(id))) wants.push(id, ...(s == 'main' ? [id] : [])); } }
  for (const id of ['ringprotection', 'cloakprotection']) if (!G.bag[id] && !G.party.some(p => Object.values(p.eq).includes(id))) wants.push(id); return wants.length ? wants[R.d(wants.length) - 1] : 'potion2';
};
G.leave = u => { // decides, once, what is on the body
  const L = { items: {}, gold: 0 }, add = s => { const [id, n] = String(s).split('*'); if (id) L.items[id] = (L.items[id] || 0) + +(n || 1); }, p = G.adv.people[u.person], m = R.monster(u.mon) || {}, one = a => a[R.d(a.length) - 1];
  if (u.pc) { for (const id of Object.values(u.eq)) if (id) add(id); return L; } const cr = G.cr(u), boss = G.boss(u), given = Story.effects(p?.dies).filter(e => e[0] == 'give').map(e => R.item(e[1]));
  for (const q of [m, p || {}]) { Story.split(q.loot).forEach(add); L.gold += Math.max(0, +q.purse || 0); }
  const gear = u.look.gear, wear = u.look.wear, has = k => given.some(g => g.type == k); if (SRD.ITEMS[gear]?.value > 1 && !has('weapon')) add('worn_' + gear); if (SRD.ITEMS[wear] && R.d(3) == 1) add('worn_' + wear); if (u.look.shield && R.d(3) == 1) add('worn_shield');
  const folk = ['humanoid', 'giant'].includes(u.kind), pockets = folk || u.kind == 'undead'; if (!boss && !pockets) return L; // beasts carry nothing
  if (folk ? R.d(3) > 1 || boss : R.d(4) == 1) L.gold += boss ? R.roll('4d6') + Math.round(cr * 10) : cr >= 2 ? R.roll('3d6+4') : cr >= .5 ? R.roll('2d6+2') : R.d(8) + 1;
  const odds = boss ? 100 : cr >= 3 ? 60 : cr >= 1 ? 30 : cr >= .5 ? 15 : 8; if (R.d(100) <= odds) add(one(LUCK[cr >= 3 ? 'deep' : cr >= 1 ? 'good' : 'small'])); if (boss && !given.some(g => g.bonus)) add(G.prize()); return L;
};
G.rich = u => !!(u.dead && u.loot && (u.loot.gold || Object.keys(u.loot.items).length));
G.bodies = (c, r = 99) => G.units.filter(u => G.rich(u) && sees(u) && dist(u, c) <= r).sort((a, b) => dist(a, c) - dist(b, c));
G.seek = () => { const us = G.sel.map(G.byId).filter(q => q && alive(q)), L = us[0] || G.lead(); if (G.combat) return R.say('Not while there is a fight on.', 'dim'); const b = L && G.bodies(L)[0]; if (!b) return R.say('There is nothing here to search.', 'dim'); const near = (us.length ? us : [L]).slice().sort((p, q) => dist(p, b) - dist(q, b))[0]; G.give(near, { k: 'loot', t: b.id, n: 0 }); V.ring(b.x, b.y, .8, '#e8c35a'); };
/* ---- the panel: everything on the bodies lying close together ---- */
UI.pile = []; UI.loot = (u, by) => { if (G.combat) return R.say('Not while there is a fight on.', 'dim'); UI.pile = [u, ...G.bodies(u, 3.5).filter(b => b != u && G.los(u, b))].filter(G.rich); if (!UI.pile.length) return UI.say('There is nothing left here.'); Sound.play('click'); UI.pileView(); };
UI.pileView = () => {
  const sum = {}, gold = UI.pile.reduce((s, u) => s + u.loot.gold, 0), names = {}; for (const u of UI.pile) { names[u.name] = (names[u.name] || 0) + 1; for (const [id, n] of Object.entries(u.loot.items)) sum[id] = (sum[id] || 0) + n; } if (!gold && !Object.keys(sum).length) { UI.pile = []; return UI.close(); }
  UI.show(`<h2>Searching the fallen</h2><p>${Object.entries(names).map(([n, k]) => esc(n) + (k > 1 ? ' × ' + k : '')).join(', ')}</p><button class="go" data-do="takeall">Take everything</button><div class="list">${gold ? `<button class="it" data-do="takegold"><span>${gold} gold</span><span>Take</span></button>` : ''}${Object.entries(sum).map(([id, n]) => `<button class="it ${/^fine_/.test(id) || R.item(id).bonus ? 'rare' : ''}" data-do="take:${esc(id)}"><span>${esc(R.item(id).n)}${n > 1 ? ' × ' + n : ''}<br><small>${esc(UI.note(R.item(id)))}</small></span><span>Take</span></button>`).join('')}</div>`, 'loot');
};
UI.takeLoot = what => { const got = []; let g = 0; const sum = {}; for (const u of UI.pile) { if (what == 'all' || what == 'gold') { g += u.loot.gold; u.loot.gold = 0; } for (const [id, n] of Object.entries(u.loot.items)) if (what == 'all' || what == 'id:' + id) { sum[id] = (sum[id] || 0) + n; delete u.loot.items[id]; } } for (const [id, n] of Object.entries(sum)) { G.put(id, n); got.push(R.item(id).n + (n > 1 ? ' × ' + n : '')); } if (g) { G.gold += g; got.push(g + ' gold'); } if (got.length) { R.say('Took ' + got.join(', '), 'good'); Sound.play('coin'); } UI.pileView(); };
