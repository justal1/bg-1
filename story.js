/* The adventure format: conditions, effects, dialogue lookup and the checker. Shared by the game and the editor.

   Conditions, joined with "," (all must be true). "!" in front means not:
     flag            someone set this flag            item:bell            the party carries it
     quest:id=stage  quest is at this stage           quest:id             quest has started
     with:id         companion is in the party        liked:id>=2          companion approval
     class:rogue     anyone in the party is one       race:highelf         likewise
     gold>=50        enough coin                      level>=4             main character's level
     killed:group    every monster in the group is dead
     nights>=2       long rests taken (or days away) since this adventure began
   Only on the Journey:  finished>=3 places finished   done:id or done:id=ending   in:id the place you are in   count:told>=3 flags whose names start with told
   Effects, joined with ",":
     set:flag  clear:flag  give:item*2  take:item  gold:50  gold:-50  xp:100 (each)  quest:id=stage
     join:id  leave:id  like:id+1  like:id-1  fight:id (person turns hostile)  spawn:group  remove:id
     go:area/x/y  heal  hurt:5 (whoever is talking)  rest  shop  end:ending

   adv.nights is a list of { n, if, do, say }: what happens while the party sleeps through the nth night. */
const Story = { TILES: {
  ' ': { n: 'Nothing', solid: 1, dark: 1, c: '#000000' }, '#': { n: 'Stone wall', solid: 1, dark: 1, c: '#5d625f' }, W: { n: 'Timber wall', solid: 1, dark: 1, c: '#6b4a30' }, R: { n: 'Rock', solid: 1, dark: 1, c: '#474f4c' },
  '.': { n: 'Flagstones', c: '#7e837c' }, '=': { n: 'Floorboards', c: '#94683f' }, ',': { n: 'Grass', c: '#5c7a3c' }, ':': { n: 'Path', c: '#9c8560' }, '"': { n: 'Bog (slow)', slow: 1, c: '#4a5436' }, '~': { n: 'Deep water', solid: 1, c: '#274f56' }, '-': { n: 'Bare earth', c: '#5f4c3a' }, T: { n: 'Tree', solid: 1, dark: 1, c: '#2f5230', under: ',' }, D: { n: 'Dead tree', solid: 1, c: '#6f6353', under: '"' } },
PROPS: { table: ['Table', 1], roundtable: ['Round table', 1], stool: ['Stool', 0], bed: ['Bed', 1], barrel: ['Barrel', 1], crate: ['Crate', 1], bookshelf: ['Bookshelf', 1], hearth: ['Hearth', 1, 1], torch: ['Standing torch', 0, 1], candles: ['Candles', 0, 1], campfire: ['Campfire', 1, 1], pillar: ['Pillar', 1], altar: ['Altar', 1], tomb: ['Tomb', 1], gravestone: ['Gravestone', 1], stone: ['Standing stone', 1], boulder: ['Boulder', 1], well: ['Well', 1], fence: ['Fence', 1], reeds: ['Reeds', 0], boat: ['Boat', 1], effigy: ['Straw effigy', 1], bell: ['Bell', 1], throne: ['Throne', 1], bones: ['Bones', 0], rug: ['Rug', 0], sign: ['Signpost', 1], cart: ['Cart', 1], stairs: ['Stairs', 0], waterwheel: ['Water wheel', 1], millstone: ['Millstone', 1], cage: ['Iron cage', 1, 1], sac: ['Fungal sac', 1], prism: ['Blue prism', 1, 1], loom: ['Loom', 1], gallows: ['Gallows', 1], house: ['House (give it a width and height, over timber wall)', 0, 1] },
MOODS: { day: 'Daylight', dusk: 'Dusk', night: 'Moonlit night', indoors: 'Indoors, warm', crypt: 'Underground, dark' } };
Story.split = s => Array.isArray(s) ? s : String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
/* G is the running game: { flags, quests, bag, gold, likes, party (units), killed(group) } */
Story.test = (cond, G) => Story.split(cond).every(c => {
  let not = false; if (c[0] == '!') { not = true; c = c.slice(1).trim(); } let v; const m = /^(gold|level|nights|finished|(?:liked|count):([\w-]+))\s*(>=|<=|=|>|<)\s*(-?\d+)$/.exec(c);
  if (m) { const a = m[1] == 'gold' ? G.gold : m[1] == 'level' ? G.party[0]?.level || 1 : m[1] == 'nights' ? G.nights || 0 : m[1] == 'finished' ? G.finished?.() || 0 : m[1].startsWith('count:') ? Object.keys(G.flags).filter(f => f.startsWith(m[2])).length : G.likes[m[2]] || 0, b = +m[4]; v = { '>=': a >= b, '<=': a <= b, '=': a == b, '>': a > b, '<': a < b }[m[3]]; }
  else {
    const i = c.indexOf(':'), k = i < 0 ? '' : c.slice(0, i), x = i < 0 ? c : c.slice(i + 1);
    if (!k) v = !!G.flags[x]; else if (k == 'item') v = (G.bag[x] || 0) > 0 || G.party.some(u => Object.values(u.eq).includes(x)); else if (k == 'with') v = G.party.some(u => (u.person == x || (G.swap && u.home?.mark == 'home' && u.home.person == x)) && !u.dead); else if (k == 'done') { const [a, how] = x.split('='); v = !!G.doneAs?.(a, how); } else if (k == 'in') v = G.camp?.mark == x;
    else if (k == 'class') v = G.party.some(u => u.cls == x && !u.dead); else if (k == 'race') v = G.party.some(u => u.race == x && !u.dead); else if (k == 'killed') v = G.killed(x);
    else if (k == 'quest') { const [q, st] = x.split('='); v = st === undefined ? G.quests[q] !== undefined : String(G.quests[q]) == st; } else v = false;
  } return not ? !v : v;
});
/* Returns [verb, argument, number] triples for the game to carry out */
Story.effects = s => Story.split(s).map(e => {
  const i = e.indexOf(':'), k = i < 0 ? e : e.slice(0, i), x = i < 0 ? '' : e.slice(i + 1); let m;
  if (k == 'like' && (m = /^([\w-]+)\s*([+-]\d+)$/.exec(x))) return [k, m[1], +m[2]]; if (k == 'give' || k == 'take') { m = x.split('*'); return [k, m[0], +(m[1] || 1)]; }
  if (k == 'quest') { m = x.split('='); return [k, m[0], m[1] ?? '1']; } if (k == 'gold' || k == 'xp' || k == 'hurt') return [k, '', +x || 0]; return [k, x, 1];
});
const VERBS = 'set clear give take gold xp quest join leave like fight spawn remove go heal hurt rest shop part road end'.split(' ');
Story.opening = (talk, G) => (talk.open || []).find(o => Story.test(o.if, G))?.to || Object.keys(talk.nodes)[0];
Story.tile = (area, x, y) => Story.TILES[area.rows[y]?.[x]] || Story.TILES[' '];

/* Every problem the checker can find, as {where, msg, bad}. bad = the adventure may not work */
Story.check = adv => {
  const out = [], bad = (where, msg) => out.push({ where, msg, bad: true }), warn = (where, msg) => out.push({ where, msg }), areas = adv.areas || {}, people = adv.people || {}, talks = adv.talks || {}, items = id => !!(SRD.ITEMS[id] || adv.items?.[id]), mons = id => !!(SRD.MONSTERS[id] || adv.monsters?.[id]);
  if (adv.format !== 1) bad('Adventure', 'This is not a version 1 adventure file.'); if (!adv.title) warn('Adventure', 'It has no title.');
  const groups = new Set(), set = new Set(), asked = [], stage = (w, q, st) => { if (!adv.quests?.[q]) bad(w, `There is no quest called "${q}".`); else if (st !== undefined && !(st in (adv.quests[q].stages || {}))) bad(w, `Quest "${q}" has no stage "${st}".`); };
  for (const a of Object.values(areas)) for (const t of a.things || []) { if (t.group) groups.add(t.group); if (t.k == 'npc' && t.group) groups.add(t.group); }
  const cond = (w, s) => { for (let c of Story.split(s)) { c = c.replace(/^!\s*/, ''); if (/^(gold|level|nights|finished|(?:liked|count):[\w-]+)\s*(>=|<=|=|>|<)\s*-?\d+$/.test(c)) continue; const [k, ...r] = c.split(':'), x = r.join(':'); if (!r.length) { if (/[<>=]/.test(k)) bad(w, `I do not understand the condition "${c}".`); else asked.push([w, k]); }
    else if (k == 'item') { if (!items(x)) bad(w, `There is no item called "${x}".`); } else if (k == 'done' || k == 'in') { } else if (k == 'with') { if (!people[x]) bad(w, `There is no person called "${x}".`); } else if (k == 'class') { if (!SRD.CLASSES[x]) bad(w, `There is no class called "${x}".`); } else if (k == 'race') { if (!SRD.RACES[x]) bad(w, `There is no race called "${x}".`); } else if (k == 'killed') { if (!groups.has(x)) bad(w, `No monsters belong to a group called "${x}".`); } else if (k == 'quest') { const [q, st] = x.split('='); stage(w, q, st); } else bad(w, `I do not understand the condition "${c}".`); } };
  const spot = (w, area, x, y) => { const a = areas[area]; if (!a) bad(w, `There is no area called "${area}".`); else if (Story.tile(a, x, y).solid) bad(w, `It leads to ${area} ${x},${y}, which is blocked.`); else if ((a.things || []).some(t => t.k == 'exit' && Math.hypot(x - Math.max(t.x, Math.min(x, t.x + (t.w || 1) - 1)), y - Math.max(t.y, Math.min(y, t.y + (t.h || 1) - 1))) < 2)) warn(w, `It leads to ${area} ${x},${y}, which is so close to a way out that the party may walk straight back. Leave two tiles.`); };
  const eff = (w, s) => { for (const [k, x, n] of Story.effects(s)) { if (!VERBS.includes(k)) bad(w, `I do not understand the effect "${k}${x && ':' + x}".`); else if (k == 'set') set.add(x); else if ((k == 'give' || k == 'take') && !items(x)) bad(w, `There is no item called "${x}".`); else if (k == 'quest') stage(w, x, n); else if (['join', 'leave', 'like', 'fight', 'remove'].includes(k) && !people[x]) bad(w, `There is no person called "${x}".`); else if (k == 'spawn' && !groups.has(x)) bad(w, `No monsters belong to a group called "${x}".`); else if (k == 'end' && !adv.endings?.[x]) bad(w, `There is no ending called "${x}".`); else if (k == 'go') { const [a, X, Y] = x.split('/'); spot(w, a, +X, +Y); } } };
  if (!adv.start || !areas[adv.start.area]) bad('Adventure', 'The starting place is missing.'); else spot('Adventure start', adv.start.area, adv.start.x, adv.start.y);
  for (const [id, a] of Object.entries(areas)) {
    if (!a.rows?.length || a.rows.some(r => r.length != a.rows[0].length)) { bad(a.name || id, 'The map rows are not all the same length.'); continue; }
    if (a.rows.length > 80 || a.rows[0].length > 80) bad(a.name || id, 'Maps can be at most 80 by 80 tiles.');
    for (const r of a.rows) for (const c of r) if (!Story.TILES[c]) { bad(a.name || id, `Unknown map symbol "${c}".`); break; }
    for (const t of a.things || []) {
      const w = `${a.name || id}, ${t.n || t.id || t.m || t.p || t.k} at ${t.x},${t.y}`; if (t.x < 0 || t.y < 0 || t.y >= a.rows.length || t.x >= a.rows[0].length) bad(w, 'It is off the map.');
      else if (['npc', 'mon', 'chest'].includes(t.k) && Story.tile(a, t.x, t.y).solid) bad(w, 'It is inside something solid.'); else if (['npc', 'mon', 'chest'].includes(t.k) && a.things.some(q => q.p == 'house' && t.x >= q.x && t.y >= q.y && t.x < q.x + (q.w || 6) && t.y < q.y + (q.h || 4))) warn(w, 'It is inside a building, where nobody can reach it. Give the building an exit to an indoor map instead.');
      if (t.k == 'npc' && !people[t.id]) bad(w, `There is no person called "${t.id}".`); if (t.k == 'mon' && !mons(t.m)) bad(w, `There is no monster called "${t.m}".`); if (t.k == 'prop' && !Story.PROPS[t.p]) bad(w, `There is no scenery called "${t.p}".`);
      if (t.k == 'exit') { if (!t.to) bad(w, 'This exit leads nowhere.'); else if (t.to[0] != 'road') spot(w, t.to[0], t.to[1], t.to[2]); } if (t.talk && !talks[t.talk]) bad(w, `There is no conversation called "${t.talk}".`); if (t.key && !items(t.key)) bad(w, `There is no item called "${t.key}".`);
      for (const it of t.items || []) if (!items(String(it).split('*')[0])) bad(w, `There is no item called "${it}".`); cond(w, t.if); eff(w, t.do); if (t.secret) cond(w, t.known);
    }
  }
  for (const q of adv.scenes || []) { cond(`Scene: ${q.talk}`, q.if); set.add('seen-' + q.talk); if (!talks[q.talk]) bad('Scenes', `There is no conversation called "${q.talk}".`); } for (const k of Object.keys(adv.clues || {})) set.add('clue-' + k); for (const e of Object.values(adv.endings || {})) for (const m of e.more || []) cond(`Ending: ${e.title}`, m.if); for (const [a, es] of Object.entries(adv.reacts || {})) for (const r of Object.values(es)) for (const id of Object.keys(r)) if (!people[id]) bad(`Reactions: ${a}`, `There is no person called "${id}".`);
  for (const q of adv.nights || []) { const w = `Night ${q.n}`; if (!(q.n > 0)) bad('Nights', 'A night needs a number, counting from 1.'); cond(w, q.if); eff(w, q.do); }
  for (const [id, p] of Object.entries(people)) { const w = p.name || id; if (p.talk && !talks[p.talk]) bad(w, `There is no conversation called "${p.talk}".`); if (p.cls && !SRD.CLASSES[p.cls]) bad(w, `There is no class called "${p.cls}".`); if (p.companion && !p.cls) bad(w, 'Companions need a class.'); for (const it of p.shop || []) if (!items(it)) bad(w, `There is no item called "${it}".`); if (p.mon && !mons(p.mon)) bad(w, `There is no monster called "${p.mon}".`); if (p.dies) eff(w, p.dies); }
  for (const [id, t] of Object.entries(talks)) {
    const seen = new Set(), go = n => { if (!n || seen.has(n)) return; seen.add(n); for (const c of t.nodes?.[n]?.say || []) { go(c.to); go(c.fail); } }; if (!Object.keys(t.nodes || {}).length) { bad(`Talk: ${id}`, 'It has no lines.'); continue; }
    for (const o of t.open || []) { cond(`Talk: ${id}`, o.if); if (!t.nodes[o.to]) bad(`Talk: ${id}`, `It opens at "${o.to}", which does not exist.`); go(o.to); } go(Object.keys(t.nodes)[0]);
    for (const [k, n] of Object.entries(t.nodes)) { const w = `Talk: ${id}, line ${k}`; if (!n.text) warn(w, 'It has no words.'); eff(w, n.do); if (n.who && !people[n.who]) bad(w, `There is no person called "${n.who}".`); if (!seen.has(k)) warn(w, 'Nothing leads here.'); for (const c of n.say || []) { cond(w, c.if); eff(w, c.do); if (c.to && !t.nodes[c.to]) bad(w, `A reply leads to "${c.to}", which does not exist.`); if (c.fail && !t.nodes[c.fail]) bad(w, `A failed check leads to "${c.fail}", which does not exist.`); if (c.skill && (!(c.skill in SRD.SKILLS) || !(c.dc > 0))) bad(w, `A reply has a broken skill check (${c.skill} ${c.dc}).`); if (c.skill && !c.fail) warn(w, 'A skill check has no line for failing, so failing just ends the conversation.'); } }
  }
  for (const [id, m] of Object.entries(adv.monsters || {})) if (!SRD.MONSTERS[m.base]) bad(`Monster: ${id}`, `It is based on "${m.base}", which does not exist.`); for (const [kind, set] of [['Monster', adv.monsters], ['Person', people]]) for (const [id, m] of Object.entries(set || {})) for (const q of Story.split(m.loot)) if (!items(q.split('*')[0].replace(/^(worn|fine)_/, ''))) bad(`${kind}: ${id}`, `It carries "${q}", which is not an item.`); for (const [id, m] of Object.entries(adv.items || {})) if (m.base && !SRD.ITEMS[m.base]) bad(`Item: ${id}`, `It is based on "${m.base}", which does not exist.`);
  for (const [w, f] of asked) if (!set.has(f)) warn(w, `Nothing ever sets the flag "${f}".`);
  return out;
};
Story.blank = () => ({ format: 1, title: 'My adventure', author: '', blurb: 'What is this adventure about?', licence: 'CC-BY-4.0', level: 1, start: { area: 'start', x: 6, y: 8 }, intro: ['You arrive.'], areas: { start: { name: 'The clearing', mood: 'dusk', rows: Array.from({ length: 24 }, (_, y) => Array.from({ length: 24 }, (_, x) => x < 2 || y < 2 || x > 21 || y > 21 ? 'T' : ',').join('')), things: [{ k: 'npc', id: 'stranger', x: 11, y: 10 }, { k: 'mon', m: 'goblin', x: 18, y: 17, group: 'goblins' }, { k: 'prop', p: 'campfire', x: 12, y: 8 }] } }, people: { stranger: { name: 'A stranger', talk: 'stranger', look: { cloth: '#6b4a5e', hair: '#3a2a20' } } }, talks: { stranger: { open: [{ if: 'killed:goblins', to: 'thanks' }], nodes: { hello: { text: 'There is a goblin in these woods. Would you see to it?', say: [{ text: 'I will.', do: 'quest:goblin=hunt' }, { text: 'Not my problem.' }] }, thanks: { text: 'You did it! Take this.', do: 'quest:goblin=done, gold:20', say: [{ text: 'Farewell.', do: 'end:hero' }] } } } }, quests: { goblin: { name: 'Goblin trouble', stages: { hunt: 'Kill the goblin in the south-east of the clearing.', done: 'The goblin is dead.' } } }, items: {}, monsters: {}, endings: { hero: { title: 'The end', text: 'The clearing is safe again.' } } });
if (typeof module !== 'undefined') module.exports = Story;
