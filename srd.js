/* Rules data from the System Reference Document 5.1 by Wizards of the Coast LLC, CC-BY-4.0 (see README).
   Distances are in feet, one map tile is 5 ft, one round is 6 seconds. */
const SRD = {};
SRD.ABIL = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
SRD.SKILLS = { acrobatics: 'dex', 'animal handling': 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int', insight: 'wis', intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis', performance: 'cha', persuasion: 'cha', religion: 'int', 'sleight of hand': 'dex', stealth: 'dex', survival: 'wis' };
SRD.XP = [0, 0, 300, 900, 2700, 6500];   // XP needed for each level; the game stops at 5
SRD.CRXP = { 0: 10, '1/8': 25, '1/4': 50, '1/2': 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900 };

SRD.RACES = {
  human: { n: 'Human', plus: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, speed: 30, note: '+1 to every ability.' },
  hilldwarf: { n: 'Hill dwarf', plus: { con: 2, wis: 1 }, speed: 25, dark: 60, tough: 1, poison: 1, note: 'Extra hit point each level. Advantage on saves against poison, and resistance to it. Darkvision.' },
  highelf: { n: 'High elf', plus: { dex: 2, int: 1 }, speed: 30, dark: 60, fey: 1, skills: ['perception'], note: 'Magic cannot put you to sleep and ghouls cannot paralyse you. Trained in Perception. Darkvision.' },
  halfling: { n: 'Lightfoot halfling', plus: { dex: 2, cha: 1 }, speed: 25, lucky: 1, brave: 1, small: 1, note: 'Lucky: rerolls every natural 1. Advantage on saves against fear.' },
  halforc: { n: 'Half-orc', plus: { str: 2, con: 1 }, speed: 30, dark: 60, relentless: 1, savage: 1, skills: ['intimidation'], note: 'Once per long rest, drops to 1 hit point instead of 0. Extra die on melee criticals.' }
};

SRD.CLASSES = {
  fighter: { n: 'Fighter', sub: 'Champion', hd: 10, saves: ['str', 'con'], main: 'str', pick: 2, skills: ['acrobatics', 'animal handling', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'survival'], armour: 3, shield: 1, martial: 1,
    array: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 }, kit: { main: 'longsword', off: 'shield', armour: 'chainmail', ranged: 'lightcrossbow' },
    note: 'Takes hits and gives them back. Second Wind, Action Surge, and two attacks a round at level 5.' },
  rogue: { n: 'Rogue', sub: 'Thief', hd: 8, saves: ['dex', 'int'], main: 'dex', pick: 4, skills: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleight of hand', 'stealth'], armour: 1, weapons: ['rapier', 'shortsword', 'longsword'],
    array: { str: 8, dex: 15, con: 13, int: 12, wis: 10, cha: 14 }, kit: { main: 'shortsword', off: 'dagger', armour: 'leather', ranged: 'shortbow' },
    note: 'Picks locks, finds traps, and hits hard when hidden or when a friend is beside the target.' },
  cleric: { n: 'Cleric', sub: 'Life', hd: 8, saves: ['wis', 'cha'], main: 'wis', cast: 'wis', pick: 2, skills: ['history', 'insight', 'medicine', 'persuasion', 'religion'], armour: 3, shield: 1,
    array: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 }, kit: { main: 'mace', off: 'shield', armour: 'chainmail', ranged: 'lightcrossbow' },
    note: 'Heals better than anyone, wears heavy armour, and turns the undead.' },
  wizard: { n: 'Wizard', sub: 'Evocation', hd: 6, saves: ['int', 'wis'], main: 'int', cast: 'int', pick: 2, skills: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'], armour: 0, weapons: ['dagger', 'quarterstaff', 'lightcrossbow'], noSimple: 1,
    array: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 }, kit: { main: 'quarterstaff', ranged: 'lightcrossbow' },
    note: 'Fragile, and the most dangerous person in the room. Sculpt Spells keeps friends out of the blast.' }
};
SRD.STYLES = { defence: 'Defence: +1 armour class in armour', duelling: 'Duelling: +2 damage with a one-handed weapon', archery: 'Archery: +2 to hit with ranged weapons', great: 'Great weapon: reroll 1s and 2s on two-handed damage' };
// Slots by character level for a full caster
SRD.SLOTS = [[], [2], [3], [4, 2], [4, 3], [4, 3, 2]];

const W = (n, d, t, p, value, range) => ({ n, type: 'weapon', dmg: d, dt: t, p, value, range });
SRD.ITEMS = {
  club: W('Club', '1d4', 'bludgeoning', 'light simple', 1), dagger: W('Dagger', '1d4', 'piercing', 'light finesse simple', 2), mace: W('Mace', '1d6', 'bludgeoning', 'simple', 5),
  quarterstaff: W('Quarterstaff', '1d6', 'bludgeoning', 'simple versatile', 1), spear: W('Spear', '1d6', 'piercing', 'simple versatile', 1), handaxe: W('Handaxe', '1d6', 'slashing', 'light simple', 5),
  battleaxe: W('Battleaxe', '1d8', 'slashing', 'versatile', 10), longsword: W('Longsword', '1d8', 'slashing', 'versatile', 15), warhammer: W('Warhammer', '1d8', 'bludgeoning', 'versatile', 15),
  rapier: W('Rapier', '1d8', 'piercing', 'finesse', 25), scimitar: W('Scimitar', '1d6', 'slashing', 'finesse light', 25), shortsword: W('Shortsword', '1d6', 'piercing', 'finesse light', 10),
  greatsword: W('Greatsword', '2d6', 'slashing', 'two', 50), greataxe: W('Greataxe', '1d12', 'slashing', 'two', 30), maul: W('Maul', '2d6', 'bludgeoning', 'two', 10),
  lightcrossbow: W('Light crossbow', '1d8', 'piercing', 'simple two loading', 25, 80), shortbow: W('Shortbow', '1d6', 'piercing', 'simple two', 25, 80), longbow: W('Longbow', '1d8', 'piercing', 'two', 50, 150),
  leather: { n: 'Leather armour', type: 'armour', ac: 11, wt: 1, value: 10 }, studded: { n: 'Studded leather', type: 'armour', ac: 12, wt: 1, value: 45 },
  hide: { n: 'Hide armour', type: 'armour', ac: 12, wt: 2, value: 10 }, chainshirt: { n: 'Chain shirt', type: 'armour', ac: 13, wt: 2, value: 50 }, scalemail: { n: 'Scale mail', type: 'armour', ac: 14, wt: 2, loud: 1, value: 50 }, breastplate: { n: 'Breastplate', type: 'armour', ac: 14, wt: 2, value: 400 }, halfplate: { n: 'Half plate', type: 'armour', ac: 15, wt: 2, loud: 1, value: 750 },
  ringmail: { n: 'Ring mail', type: 'armour', ac: 14, wt: 3, loud: 1, value: 30 }, chainmail: { n: 'Chain mail', type: 'armour', ac: 16, wt: 3, loud: 1, str: 13, value: 75 }, splint: { n: 'Splint', type: 'armour', ac: 17, wt: 3, loud: 1, str: 15, value: 200 }, plate: { n: 'Plate', type: 'armour', ac: 18, wt: 3, loud: 1, str: 15, value: 1500 },
  shield: { n: 'Shield', type: 'shield', ac: 2, value: 10 },
  potion: { n: 'Potion of healing', type: 'potion', heal: '2d4+2', value: 50 }, potion2: { n: 'Potion of greater healing', type: 'potion', heal: '4d4+4', value: 150 }, antitoxin: { n: 'Antitoxin', type: 'potion', cure: 'poisoned', value: 50 },
  scrollfireball: { n: 'Scroll of fireball', type: 'scroll', spell: 'fireball', value: 200 }, scrollrevivify: { n: 'Scroll of revivify', type: 'scroll', spell: 'revivify', value: 300 },
  scrollshatter: { n: 'Scroll of shatter', type: 'scroll', spell: 'shatter', value: 90 }, scrollweb: { n: 'Scroll of web', type: 'scroll', spell: 'web', value: 90 },
  ringprotection: { n: 'Ring of protection', type: 'ring', ac: 1, save: 1, value: 500, desc: '+1 to armour class and saving throws.' }, cloakprotection: { n: 'Cloak of protection', type: 'cloak', ac: 1, save: 1, value: 500, desc: '+1 to armour class and saving throws.' },
  scrollsleep: { n: 'Scroll of sleep', type: 'scroll', spell: 'sleep', value: 40 }, scrollbless: { n: 'Scroll of bless', type: 'scroll', spell: 'bless', value: 40 },
  garnet: { n: 'Garnet', type: 'misc', value: 20, desc: 'A merchant would pay for this.' }, pearl: { n: 'Black pearl', type: 'misc', value: 100, desc: 'A merchant would pay well for this.' },
  tools: { n: "Thieves' tools", type: 'misc', value: 25, desc: 'Needed to pick locks and disarm traps.' }
};

/* target: foe | ally | point | self | dead.  time: a = action, b = bonus action.  up = extra dice per slot level above the spell's own */
SRD.SPELLS = {
  firebolt: { n: 'Fire bolt', lv: 0, cls: 'wizard', range: 120, target: 'foe', atk: 1, dmg: '1d10', dt: 'fire', col: '#ff7a2a', d: 'Ranged spell attack for 1d10 fire damage.' },
  rayfrost: { n: 'Ray of frost', lv: 0, cls: 'wizard', range: 60, target: 'foe', atk: 1, dmg: '1d8', dt: 'cold', cond: 'slowed', dur: 6, col: '#9fe4ff', d: 'Ranged spell attack for 1d8 cold damage, and slows by 10 ft.' },
  sacredflame: { n: 'Sacred flame', lv: 0, cls: 'cleric', range: 60, target: 'foe', save: 'dex', dmg: '1d8', dt: 'radiant', col: '#ffe9a0', d: 'Dexterity save or 1d8 radiant damage.' },
  magicmissile: { n: 'Magic missile', lv: 1, cls: 'wizard', range: 120, target: 'foe', darts: 3, dmg: '1d4+1', dt: 'force', col: '#c9a4ff', d: 'Three darts that never miss, 1d4+1 force damage each. One more dart per higher slot.' },
  sleep: { n: 'Sleep', lv: 1, cls: 'wizard', range: 90, target: 'point', shape: 'sphere', size: 20, pool: '5d8', up: '2d8', cond: 'asleep', dur: 60, col: '#8fa2ff', d: 'Puts up to 5d8 hit points of creatures to sleep, weakest first. No save. Damage wakes them.' },
  burninghands: { n: 'Burning hands', lv: 1, cls: 'wizard', range: 0, target: 'point', shape: 'cone', size: 15, save: 'dex', half: 1, dmg: '3d6', up: '1d6', dt: 'fire', col: '#ff7a2a', d: '15 ft cone, 3d6 fire damage, Dexterity save for half.' },
  thunderwave: { n: 'Thunderwave', lv: 1, cls: 'wizard', range: 0, target: 'point', shape: 'cone', size: 15, wide: 1, save: 'con', half: 1, dmg: '2d8', up: '1d8', dt: 'thunder', push: 10, col: '#cfe6ff', d: '15 ft blast, 2d8 thunder damage and a 10 ft shove, Constitution save for half and no shove.' },
  magearmour: { n: 'Mage armour', lv: 1, cls: 'wizard', range: 5, target: 'ally', cond: 'magearmour', dur: 28800, col: '#a9c7ff', d: 'Armour class becomes 13 + Dexterity while wearing no armour. Lasts 8 hours.' },
  shield: { n: 'Shield', lv: 1, cls: 'wizard', reaction: 1, col: '#a9c7ff', d: 'Reaction, cast for you: when a hit would land and +5 armour class would stop it, it does.' },
  shatter: { n: 'Shatter', lv: 2, cls: 'wizard', range: 60, target: 'point', shape: 'sphere', size: 10, save: 'con', half: 1, dmg: '3d8', up: '1d8', dt: 'thunder', col: '#cfe6ff', d: '10 ft burst, 3d8 thunder damage, Constitution save for half.' },
  scorchingray: { n: 'Scorching ray', lv: 2, cls: 'wizard', range: 120, target: 'foe', atk: 1, rays: 3, dmg: '2d6', dt: 'fire', col: '#ff7a2a', d: 'Three spell attacks, 2d6 fire damage each. One more ray per higher slot.' },
  mistystep: { n: 'Misty step', lv: 2, cls: 'wizard', time: 'b', range: 30, target: 'point', step: 1, col: '#d6e2e4', d: 'Bonus action: step through mist to a spot you can see within 30 ft.' },
  web: { n: 'Web', lv: 2, cls: 'wizard', range: 60, target: 'point', shape: 'sphere', size: 10, zone: 'web', conc: 1, dur: 600, save: 'dex', col: '#e6e6da', d: 'Sticky webs fill the area. Dexterity save or restrained; a Strength check breaks free. Concentration.' },
  fireball: { n: 'Fireball', lv: 3, cls: 'wizard', range: 150, target: 'point', shape: 'sphere', size: 20, save: 'dex', half: 1, dmg: '8d6', up: '1d6', dt: 'fire', col: '#ff6a1a', d: '20 ft burst, 8d6 fire damage, Dexterity save for half. Friends burn too.' },
  lightningbolt: { n: 'Lightning bolt', lv: 3, cls: 'wizard', range: 0, target: 'point', shape: 'line', size: 100, save: 'dex', half: 1, dmg: '8d6', up: '1d6', dt: 'lightning', col: '#bfe0ff', d: '100 ft line, 8d6 lightning damage, Dexterity save for half.' },
  curewounds: { n: 'Cure wounds', lv: 1, cls: 'cleric', range: 5, target: 'ally', heal: '1d8', up: '1d8', col: '#ffe9a0', d: 'Touch: heals 1d8 + Wisdom.' },
  healingword: { n: 'Healing word', lv: 1, cls: 'cleric', time: 'b', range: 60, target: 'ally', heal: '1d4', up: '1d4', col: '#ffe9a0', d: 'Bonus action, 60 ft: heals 1d4 + Wisdom. Good for getting a friend off the floor.' },
  bless: { n: 'Bless', lv: 1, cls: 'cleric', range: 30, target: 'ally', many: 3, cond: 'blessed', dur: 60, conc: 1, col: '#ffe9a0', d: 'The target and the two nearest allies add 1d4 to attacks and saves. Concentration.' },
  guidingbolt: { n: 'Guiding bolt', lv: 1, cls: 'cleric', range: 120, target: 'foe', atk: 1, dmg: '4d6', up: '1d6', dt: 'radiant', cond: 'guided', dur: 6, col: '#ffe9a0', d: 'Ranged spell attack for 4d6 radiant damage. The next attack on the target has advantage.' },
  inflictwounds: { n: 'Inflict wounds', lv: 1, cls: 'cleric', range: 5, target: 'foe', atk: 1, dmg: '3d10', up: '1d10', dt: 'necrotic', col: '#7dbf6a', d: 'Melee spell attack for 3d10 necrotic damage.' },
  shieldfaith: { n: 'Shield of faith', lv: 1, cls: 'cleric', time: 'b', range: 60, target: 'ally', cond: 'faith', dur: 600, conc: 1, col: '#ffe9a0', d: 'Bonus action: +2 armour class. Concentration.' },
  holdperson: { n: 'Hold person', lv: 2, cls: 'cleric wizard', range: 60, target: 'foe', kind: 'humanoid', save: 'wis', cond: 'paralysed', dur: 60, again: 1, conc: 1, col: '#c9a4ff', d: 'Wisdom save or paralysed, humanoids only. Hits from beside it are criticals. Saves again each round. Concentration.' },
  aid: { n: 'Aid', lv: 2, cls: 'cleric', range: 30, target: 'ally', many: 3, aid: 5, col: '#ffe9a0', d: 'The target and two nearest allies gain 5 hit points and 5 maximum until a long rest.' },
  lesserrestoration: { n: 'Lesser restoration', lv: 2, cls: 'cleric', range: 5, target: 'ally', cure: 'poisoned paralysed', col: '#ffe9a0', d: 'Touch: ends poison or paralysis.' },
  spiritualweapon: { n: 'Spiritual weapon', lv: 2, cls: 'cleric', time: 'b', range: 60, target: 'foe', atk: 1, dmg: '1d8', addmod: 1, dt: 'force', cond: 'spiritweapon', onself: 1, dur: 60, col: '#ffe9a0', d: 'Bonus action: a floating weapon hits for 1d8 + Wisdom, and again each round for a minute.' },
  massheal: { n: 'Mass healing word', lv: 3, cls: 'cleric', time: 'b', range: 60, target: 'ally', many: 6, heal: '1d4', up: '1d4', col: '#ffe9a0', d: 'Bonus action: the target and up to five nearest allies heal 1d4 + Wisdom.' },
  revivify: { n: 'Revivify', lv: 3, cls: 'cleric', range: 5, target: 'dead', col: '#ffe9a0', d: 'Returns a dead companion to life with 1 hit point. (The one-minute limit and diamond cost are waived.)' },
  spiritguardians: { n: 'Spirit guardians', lv: 3, cls: 'cleric', target: 'self', cond: 'guardians', dur: 600, conc: 1, col: '#ffe9a0', d: 'Enemies within 15 ft take 3d8 radiant damage each round, Wisdom save for half. Concentration.' }
};

/* Condition names shown to players. bad = drawn as a harmful effect */
SRD.CONDS = { blessed: ['Blessed'], guided: ['Lit by guiding bolt', 1], slowed: ['Slowed', 1], paralysed: ['Paralysed', 1], restrained: ['Restrained', 1], prone: ['Prone', 1], poisoned: ['Poisoned', 1], asleep: ['Asleep', 1], frightened: ['Frightened', 1], turned: ['Turned', 1], shielded: ['Shield spell'], faith: ['Shield of faith'], magearmour: ['Mage armour'], hidden: ['Hidden'], spiritweapon: ['Spiritual weapon'], guardians: ['Spirit guardians'], dash: ['Dashing'], fleeing: ['Running away', 1] };

const M = (n, kind, cr, ac, hp, speed, a, atks, x) => Object.assign({ n, kind, cr, ac, hp, speed, abil: { str: a[0], dex: a[1], con: a[2], int: a[3], wis: a[4], cha: a[5] }, atks, multi: 1, look: 'human' }, x);
const A = (n, hit, dmg, dt, x) => Object.assign({ n, hit, dmg, dt }, x);
SRD.MONSTERS = {
  rat: M('Giant rat', 'beast', '1/8', 12, '2d6', 30, [7, 15, 11, 2, 10, 4], [A('Bite', 4, '1d4+2', 'piercing')], { look: 'rat', pack: 1 }),
  wolf: M('Wolf', 'beast', '1/4', 13, '2d8+2', 40, [12, 15, 12, 3, 12, 6], [A('Bite', 4, '2d4+2', 'piercing', { save: ['str', 11], cond: 'prone', dur: 6 })], { look: 'wolf', pack: 1 }),
  spider: M('Giant spider', 'beast', 1, 14, '4d10+4', 30, [14, 16, 12, 2, 11, 4], [A('Bite', 5, '1d8+3', 'piercing', { extra: '2d8', edt: 'poison', save: ['con', 11], half: 1 }), A('Web', 5, '', '', { range: 30, cond: 'restrained', dur: 60, breakdc: 12, recharge: 5 })], { look: 'spider' }),
  bandit: M('Bandit', 'humanoid', '1/8', 12, '2d8+2', 30, [11, 12, 12, 10, 10, 10], [A('Scimitar', 3, '1d6+1', 'slashing'), A('Light crossbow', 3, '1d8+1', 'piercing', { range: 80 })], { gear: 'scimitar', wear: 'leather' }),
  thug: M('Thug', 'humanoid', '1/2', 11, '5d8+10', 30, [15, 11, 14, 10, 10, 11], [A('Mace', 4, '1d6+2', 'bludgeoning')], { multi: 2, pack: 1, gear: 'mace', wear: 'leather' }),
  guard: M('Guard', 'humanoid', '1/8', 16, '2d8+2', 30, [13, 12, 12, 10, 11, 10], [A('Spear', 3, '1d6+1', 'piercing')], { gear: 'spear', wear: 'chainshirt', shield: 1 }),
  commoner: M('Commoner', 'humanoid', 0, 10, '1d8', 30, [10, 10, 10, 10, 10, 10], [A('Club', 2, '1d4', 'bludgeoning')], { gear: 'club' }),
  cultist: M('Cultist', 'humanoid', '1/8', 12, '2d8', 30, [11, 12, 10, 10, 11, 10], [A('Scimitar', 3, '1d6+1', 'slashing')], { gear: 'scimitar', hood: 1 }),
  cultfanatic: M('Cult fanatic', 'humanoid', 2, 13, '6d8+6', 30, [11, 14, 12, 10, 13, 14], [A('Dagger', 4, '1d4+2', 'piercing')], { multi: 2, gear: 'dagger', hood: 1, spells: { inflictwounds: 2, holdperson: 2 }, dc: 11, sp: 3 }),
  goblin: M('Goblin', 'humanoid', '1/4', 15, '2d6', 30, [8, 14, 10, 10, 8, 8], [A('Scimitar', 4, '1d6+2', 'slashing'), A('Shortbow', 4, '1d6+2', 'piercing', { range: 80 })], { look: 'goblin', gear: 'scimitar', wear: 'leather', slip: 1 }),
  orc: M('Orc', 'humanoid', '1/2', 13, '2d8+6', 30, [16, 12, 16, 7, 11, 10], [A('Greataxe', 5, '1d12+3', 'slashing'), A('Javelin', 5, '1d6+3', 'piercing', { range: 30 })], { look: 'orc', gear: 'greataxe', wear: 'hide' }),
  ogre: M('Ogre', 'giant', 2, 11, '7d10+21', 40, [19, 8, 16, 5, 7, 7], [A('Greatclub', 6, '2d8+4', 'bludgeoning')], { look: 'ogre', gear: 'club' }),
  skeleton: M('Skeleton', 'undead', '1/4', 13, '2d8+4', 30, [10, 14, 15, 6, 8, 5], [A('Shortsword', 4, '1d6+2', 'piercing')], { look: 'skeleton', gear: 'shortsword', vuln: ['bludgeoning'], immune: ['poison'], noc: ['poisoned'] }),
  skeletonarcher: M('Skeleton archer', 'undead', '1/4', 13, '2d8+4', 30, [10, 14, 15, 6, 8, 5], [A('Shortsword', 4, '1d6+2', 'piercing'), A('Shortbow', 4, '1d6+2', 'piercing', { range: 80 })], { look: 'skeleton', gear: 'shortbow', vuln: ['bludgeoning'], immune: ['poison'], noc: ['poisoned'] }),
  zombie: M('Zombie', 'undead', '1/4', 8, '3d8+9', 20, [13, 6, 16, 3, 6, 5], [A('Slam', 3, '1d6+1', 'bludgeoning')], { look: 'zombie', fortitude: 1, immune: ['poison'], noc: ['poisoned'] }),
  ghoul: M('Ghoul', 'undead', 1, 12, '5d8', 30, [13, 15, 10, 7, 10, 6], [A('Claws', 4, '2d4+2', 'slashing', { save: ['con', 10], cond: 'paralysed', dur: 60, again: 1, elf: 1 })], { look: 'ghoul', immune: ['poison'], noc: ['poisoned'] }),
  shadow: M('Shadow', 'undead', '1/2', 12, '3d8+3', 40, [6, 14, 13, 6, 10, 8], [A('Strength drain', 4, '2d6+2', 'necrotic', { drain: 'str' })], { look: 'shadow', vuln: ['radiant'], immune: ['necrotic', 'poison'], resist: ['acid', 'cold', 'fire', 'lightning', 'thunder', 'bludgeoning', 'piercing', 'slashing'], noc: ['poisoned', 'frightened', 'paralysed', 'prone', 'restrained'] }),
  specter: M('Specter', 'undead', 1, 12, '5d8', 50, [1, 14, 11, 10, 10, 11], [A('Life drain', 4, '3d6', 'necrotic')], { look: 'shadow', immune: ['necrotic', 'poison'], resist: ['acid', 'cold', 'fire', 'lightning', 'thunder', 'bludgeoning', 'piercing', 'slashing'], noc: ['poisoned', 'paralysed', 'prone', 'restrained', 'asleep'] }),
  wight: M('Wight', 'undead', 3, 14, '6d8+18', 30, [15, 14, 16, 10, 13, 15], [A('Longsword', 4, '1d8+2', 'slashing'), A('Longbow', 4, '1d8+2', 'piercing', { range: 150 })], { multi: 2, look: 'wight', gear: 'longsword', wear: 'chainshirt', resist: ['necrotic', 'bludgeoning', 'piercing', 'slashing'], immune: ['poison'], noc: ['poisoned'] }),
  animatedarmour: M('Animated armour', 'construct', 1, 18, '6d8+6', 25, [14, 11, 13, 1, 3, 1], [A('Slam', 4, '1d6+2', 'bludgeoning')], { multi: 2, look: 'armour', wear: 'plate', immune: ['poison', 'psychic'], noc: ['poisoned', 'frightened', 'paralysed'] }),
  troll: M('Troll', 'giant', 5, 15, '8d10+40', 30, [18, 13, 20, 7, 9, 7], [A('Claw', 7, '2d6+4', 'slashing')], { multi: 3, look: 'troll', regen: 10 })
};
if (typeof module !== 'undefined') module.exports = SRD;
