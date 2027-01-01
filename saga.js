/* The story that runs through the whole journey. It lives in adventures/crossways.json, an ordinary adventure whose place on the map is the inn, with four extra lists:
     scenes  [{ when: 'road' | 'camp', if, talk }]     conversations that happen while travelling, or at a long rest inside any other adventure; each happens once
     reacts  { adventure: { ending: { person: [approval, words] } } }   what travelling companions think of how you finished a place
     clues   { adventure: words }                      what you learn there about the larger story
     endings { id: { title, text, more: [{ if, text }] } }              extra paragraphs, for what became of people
   While a scene plays somewhere else, the flags, quests and approval of the Crossways are swapped in (G.swap) and put back afterwards. */
G.swap = null;
const isOur = (u, id) => u.home?.mark == 'home' && (!id || u.home.person == id);
G.whois = id => [...G.party, ...(G.camp?.rest || [])].find(u => isOur(u, id));
G.saga = () => { const C = G.camp; if (!C || !UI.crossways) return null; if (C.mark == 'home' && G.on) return G; return C.visits.home ||= { adv: JSON.parse(JSON.stringify(UI.crossways)), flags: {}, quests: {}, likes: {}, world: {}, nights: 0, day: C.day, rise: 0, bag: {}, fresh: 1 }; };
G.finished = () => Object.keys(G.camp?.done || {}).filter(k => k != 'home').length;
G.doneAs = (id, how) => { const C = G.camp; if (!C?.done[id]) return false; if (!how) return true; const a = UI.shelf.find(q => q.id == id); return (C.how?.[id] ?? Object.entries(a?.endings || {}).find(([, e]) => e.title == C.done[id])?.[0]) == how; };

/* ---- scenes ---- */
UI.scene = (talk, then) => { const S = G.saga(); if (!S?.adv.talks[talk]) { then?.(); return false; } if (S == G) { UI.talk(talk, G.units.find(u => u.person == talk)); return true; } G.swap = { adv: G.adv, flags: G.flags, quests: G.quests, likes: G.likes, then }; for (const k of ['adv', 'flags', 'quests', 'likes']) G[k] = S[k]; UI.talk(talk, G.whois(talk)); return true; };
G.unswap = () => { const s = G.swap; if (!s) return null; G.swap = null; for (const k of ['adv', 'flags', 'quests', 'likes']) G[k] = s[k]; return s; };
G.sceneFor = when => { const S = G.saga(); if (!S || S == G || G.swap) return null; const keep = { flags: G.flags, quests: G.quests, likes: G.likes, adv: G.adv }; Object.assign(G, { flags: S.flags, quests: S.quests, likes: S.likes, adv: S.adv }); G.swap = {}; const s = (S.adv.scenes || []).find(q => q.when.split(' ').includes(when) && !S.flags['seen-' + q.talk] && Story.test(q.if, G)); G.swap = null; Object.assign(G, keep); if (s) S.flags['seen-' + s.talk] = 1; return s?.talk || null; };
{ const end = UI.endTalk; UI.endTalk = u => { if (!G.swap) return end(u); $('#talk').hidden = true; UI.talking = false; UI.later = null; const s = G.unswap(); UI.refresh(); s.then?.(); };
  const save = G.save; G.save = slot => G.swap ? false : save(slot); const load = G.load; G.load = slot => { G.swap = null; return load(slot); }; const title = UI.title; if (title) UI.title = () => { G.swap = null; title(); };
  const rest = G.rest; G.rest = long => { const t = R.now; rest(long); if (!long || R.now == t || !G.camp || G.over || G.combat) return; const k = G.sceneFor('camp'); if (!k) return; const go = () => { if (G.on && !G.combat && !G.over) UI.scene(k, () => G.save('auto')); }; if (UI.open) UI.next = go; else go(); }; }

/* ---- somebody goes for good, and leaves what you gave them ---- */
G.part = id => { const u = G.whois(id) || G.party.find(q => q.person == id) || G.units.find(q => q.person == id); if (!u) return; for (const k in u.eq) if (u.eq[k] && G.party.includes(u)) { G.put(u.eq[k]); u.eq[k] = null; } G.party = G.party.filter(q => q != u); G.sel = G.sel.filter(i => i != u.id); G.units = G.units.filter(q => q != u); if (G.camp) G.camp.rest = G.camp.rest.filter(q => q != u); if (G.on) G.drop(u); R.say(`${u.name} has gone`, 'bad'); };

/* ---- the inn: whoever waits there is really there ---- */
G.homeIn = world => { const C = G.camp, adv = G.adv, a = adv.areas[adv.start.area]; const w = world[adv.start.area] ||= { units: [], made: {}, open: {}, fired: {}, spotted: {}, seen: new Array(a.rows.length * a.rows[0].length).fill(0) };
  for (const u of C.rest.filter(u => isOur(u))) { const i = a.things.findIndex(t => t.k == 'npc' && t.id == u.home.person), t = a.things[i] || { x: adv.start.x, y: adv.start.y }; C.rest = C.rest.filter(q => q != u); Object.assign(u, { person: u.home.person, side: 'neutral', x: t.x + .5, y: t.y + .5, order: null, path: null }); if (i >= 0) w.made[i] = 1; w.units = w.units.filter(q => q.person != u.person); w.units.push(u); }
  if (adv.people.trader) adv.people.trader.shop = G.stock(); };
G.homeOut = world => { for (const w of Object.values(world)) for (const u of (w.units || []).slice()) if (isOur(u) || u.joined) { w.units = w.units.filter(q => q != u); if (u.dead) continue; u.home = { mark: 'home', person: u.person || u.home.person }; for (const k of ['person', 'thing', 'group']) delete u[k]; u.side = 'party'; u.order = u.path = null; u.conds = []; G.camp.rest.push(u); } };

/* ---- what they made of it ---- */
G.judge = (mark, how) => { const S = G.saga(), A = S?.adv; if (!A) return; const out = [], R1 = A.reacts?.[mark]?.[how] || {}; for (const u of G.party) { const r = !u.dead && isOur(u) && R1[u.home.person]; if (!r) continue; S.likes[u.home.person] = (S.likes[u.home.person] || 0) + r[0]; out.push(`<div class="it row who"><img class="face s" src="${UI.face(u)}" alt=""><span><b>${esc(u.name)}</b> <small class="${r[0] > 0 ? 'good' : r[0] < 0 ? 'bad' : ''}">${r[0] > 0 ? 'approves' : r[0] < 0 ? 'disapproves' : ''}</small><br>${em(r[1])}</span></div>`); }
  const clue = A.clues?.[mark]; if (clue && !S.flags['clue-' + mark]) S.flags['clue-' + mark] = 1; if (out.length || clue) UI.show(`<h2>On the road again</h2>${clue ? `<div class="prose"><p>${em(clue)}</p></div>` : ''}<div class="list">${out.join('')}</div><button class="go" data-do="close">Go on</button>`); };
G.feels = u => { const S = G.saga(), id = u.person && G.camp?.mark == 'home' && G.on ? u.person : isOur(u) ? u.home.person : null; if (!S || !id || !S.adv.people[id]?.companion) return ''; const n = S.likes[id] || 0; return `<div class="row"><span style="flex:1">${n >= 6 ? 'Would follow you anywhere' : n >= 3 ? 'Trusts you' : n >= 1 ? 'Likes you' : n > -2 ? 'Has not decided about you' : n > -4 ? 'Is unhappy with you' : 'Is thinking of leaving'}</span>${G.combat || u.dead ? '' : `<button data-do="chat:${id}">Talk to ${esc(u.name.split(' ')[u.name.startsWith('Sister') ? 1 : 0])}</button>`}</div>`; };
/* One ending takes places off the map */
G.aftermath = how => { const C = G.camp, f = C.visits.home?.flags || {}; if (how == 'swap') { C.lost = Object.keys(ROAD.spots).filter(k => f['told-' + k]); for (const k of C.lost) delete C.visits[k]; } };
