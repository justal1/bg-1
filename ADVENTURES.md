# Making adventures for BG Minus 1
The easy way is the editor: press **Make an adventure** on the title screen. It covers everything here, checks your work, and **Play it** starts your adventure at once. File, then "A copy of The Drowned Bell", lets you take the starter adventure apart.

An adventure is one JSON file, so it can also be written by hand, by a script or by an AI. Open it in the editor and press Check.

    { "format": 1, "title": "", "author": "", "blurb": "", "licence": "CC-BY-4.0",
      "level": 3,                                   characters start at this level, 1 to 5
      "start": { "area": "inn", "x": 12, "y": 13 }, "intro": ["page", "page"],
      "areas": {}, "people": {}, "talks": {}, "quests": {}, "items": {}, "monsters": {}, "endings": {} }

**areas**: `{ name, mood, rows, things }`. Mood is day, dusk, night, indoors or crypt. `rows` is a list of equal-length strings, one symbol per 5 ft tile, at most 80 by 80:
`#` stone wall, `W` timber wall, `R` rock, `.` flagstones, `=` floorboards, `,` grass, `:` path, `"` bog (slow), `~` deep water, `-` earth, `T` tree, `D` dead tree, space for nothing.

**things** in an area, each with `k`, `x`, `y` and an optional `if`:
| k | Fields |
|---|---|
| npc | `id` of a person, `group`, `hidden` |
| mon | `m` monster, `n` name, `group`, `hidden` (until `spawn:group`) |
| chest | `n`, `items` (`["potion*2"]`), `gold`, `lock`, `key`, `trap: {dc, save, dmg, dt}` |
| door | `n`, `w`, `h`, `lock`, `key`, `do`, `secret` (difficulty to notice: it looks like wall until then), `known` (a condition: found at once if true) |
| exit | `n`, `w`, `h`, `to: [area, x, y]`, `say` if closed. A door or prop whose `if` is false also shows its `say` |
| trap | `n`, `w`, `h`, `dc`, `save`, `dmg`, `dt` |
| (a building) | prop `house` with `w` and `h`. It is solid. To let people in, put an `exit` on its front wall, leading to an indoor area: a click anywhere on the building then uses it |
| zone | `w`, `h`, `once`, `say`, `talk`, `do` |
| prop | `p` scenery, `r` turn in degrees, `look`, `talk`, `do` |

**people**: `{ name, talk, look, shop, dies }`, plus `companion: true, cls, race, level, skills` for someone who can join, or `mon` for the monster they fight as.

**talks**: `{ open: [{if, to}], nodes: { id: { text, who, do, say: [{ text, to, if, do, skill, dc, fail }] } } }`. A reply with no `to` ends the talk.

**Conditions**, joined by commas, all must hold, `!` means not: `flag`, `item:bell`, `quest:id`, `quest:id=stage`, `with:person`, `liked:person>=2`, `killed:group`, `class:rogue`, `race:highelf`, `gold>=50`, `level>=4`, `nights>=2`.

**Effects**, joined by commas: `set:flag`, `clear:flag`, `give:item*2`, `take:item`, `gold:50`, `gold:-50`, `xp:100`, `quest:id=stage`, `join:person`, `leave:person`, `like:person+1`, `like:person-1`, `fight:person`, `spawn:group`, `remove:person`, `go:area/x/y`, `heal`, `hurt:5` (whoever is talking, never to death), `rest`, `shop`, `end:ending`.

**nights**: `[{ n, if, do, say }]`: what happens while the party sleeps through the nth long rest. `say` is shown in the morning. Days spent away on the Journey count as nights, and the game warns people about that when they leave. `remove:person` works even if they are in another area. Say early on that time matters: nobody likes a hidden deadline.

On the Journey only: `finished>=3`, `done:drowned-bell=rest`, `in:home`, and `count:told>=2` (flags whose names start with `told`). Put a word between asterisks to stress it: `"It is *not* me."` An ending may have `more: [{ if, text }]`, paragraphs shown only if they are true.

**items** and **monsters** may have a `base` from `srd.js`, and override any of its fields: `{ "base": "longsword", "name": "Heron", "bonus": 1, "extra": "1d4 cold" }`.

Experience needed: level 2 at 300, 3 at 900, 4 at 2,700, 5 at 6,500. Monster experience is shared out; `xp:` goes to each character in full.
Enemies leave their weapon, some coin and sometimes more on their own. To choose, give a monster or a person `"loot": ["potion", "garnet*2"]` and `"purse": 30`: those are always there. Put `fine_` before a weapon, armour or shield for a +1 version (`fine_longsword`), or `worn_` for one that is hard to sell. A person's `dies: give:` still goes straight to the party, which is safest for keys.
Monster `look` can be any body in `world.js`, including `centipede`, `slug`, `suraru` (a lizard that walks upright) and `queen` (a beak and a crest). Add `"credit"` to show a line of credit on the title screen and at the ending; adaptations of other people's work need one.
On the Journey, your adventure appears on the map for anyone who has it, and parties arrive with their own people and gear, often above your `level`. Anything worth gold leaves with them; give keys and quest objects a `value` of 0 and they stay. Put an exit back to the starting area, because that is where people may leave for the map.
Keep the SRD credit from the README if you publish, and do not use names belonging to Wizards of the Coast.
