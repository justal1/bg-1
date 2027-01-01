# BG Minus 1
A party RPG in the manner of Baldur's Gate 1 and 2, using D&D fifth edition rules, with an editor for making adventures.
Three.js r147, plain scripts, no build step. Run `./play.sh`, then open http://localhost:8801 (editor: `/editor.html`).

| File | What it does |
|---|---|
| `srd.js` | Rules data: classes, races, items, spells, monsters |
| `rules.js` | Rules engine: dice, attacks, saves, spells, death, rests. No drawing, no map |
| `story.js` | Adventure format: conditions, effects, and the checker |
| `world.js` | Drawing: painted ground, scenery, figures, portraits, fog of war, effects |
| `game.js` | The running game: orders, paths, rounds, monster minds, saving |
| `tactics.js` | Difficulty settings, companions' tactics, monsters' minds |
| `loot.js` | What the fallen carry, and searching them |
| `road.js` | The journey: the world map, travel, and what a party keeps between adventures |
| `saga.js` | The story that runs through the journey: scenes on the road, what companions think, who waits at the inn |
| `ui.js`, `main.js` | Panels and conversations; title screen, mouse, touch and keys |
| `editor.html/.js/.css` | The adventure editor |
| `adventures/` | `drowned-bell.json`, the starter adventure, and seven adapted from other people's (see the end). Format guide: `ADVENTURES.md` |

## The Journey
One party of up to six walks between every adventure on a map. Gear, gold, valuables and experience go with them; keys and quest papers stay behind. You can leave an adventure from where you came in and go back later. Anyone who does not fit waits at the Crossways, which also has a market and raises the dead. Travelling rests everybody. For each level a party is above an adventure's, its enemies get 35% more hit points, +1 to hit and a fifth more damage. Adventures made in the editor appear in the east of the map. A new built-in adventure needs a spot and a road in `ROAD`, at the top of `road.js`.
The journey has its own saves (`barrow-save-camp-*`), so playing one adventure alone never disturbs it.

## Where it departs from the tabletop
- Time is real, with pause. Everyone has their own 6-second round: one action, bonus action and reaction. Initiative decides who starts sooner.
- In a fight people cover twice their listed speed, so that fights keep moving.
- Ability scores are rolled, 4d6 drop the lowest, with unlimited rerolls, store and recall, and points moved one for one between scores (3 to 18) as in Baldur's Gate, or bought with 27 points.
- Monsters shoot from at most 35 ft, so nobody is hit by something they cannot see.
- Levels 1 to 5; fighter (Champion), rogue (Thief), cleric (Life), wizard (Evocation). Feats, multiclassing, ammunition, spell components and encumbrance are left out.
- Wizards can prepare any wizard spell in the game. Spells use the lowest slot available.
- Anyone still dying when a fight ends gets up with 1 hit point. Revivify has no time limit and no diamond cost.
- Spirit Guardians strikes each enemy at the start of its round. Thunderwave is a wide cone.

## What the arena showed (1 January 2027, party of five left to its own tactics)
Core is comfortable, Hard knocks one person down in most fights, Brutal loses some. Clever targeting does not win monsters more fights than going for the nearest: it costs the party more spells instead. Use the difficulty settings for challenge.

## Tests (no Node needed). They are independent, so run them side by side
    test/rules.sh                                         # rules engine against expected odds
    python3 test/cdp.py test/controls.py                  # mouse, keys, touch, saving, hostile files
    PAGE=editor.html python3 test/cdp.py test/editor.py   # makes an adventure and plays it
    python3 test/cdp.py test/roll.py                      # rolling ability scores
    python3 test/cdp.py test/glitch.py                    # share of pixels that flicker as the view slides
    python3 test/cdp.py test/glitch2.py things            # the same for every prop and creature (or: walk)
    python3 test/cdp.py test/crowd.py                     # parties of six must not jam
    python3 test/cdp.py test/saga.py checks               # the main story: scenes, opinions, people leaving
    python3 test/cdp.py test/saga.py home 1 core 4        # a bot plays the main story: home | burn | swap | keeper
    python3 test/cdp.py test/nights.py                    # the clock in Twin Lakes, and days spent away
    python3 test/cdp.py test/tactics.py                   # tactics, orders, pausing, difficulty
    python3 test/cdp.py test/road.py                      # the journey: travel, leaving halfway, gear, saving
    python3 test/cdp.py test/solid.py                     # nobody walks through a building, and every door works
    python3 test/cdp.py test/rise.py 5 4                  # does a level 1 place stay worth fighting in at level 5
    python3 test/cdp.py test/phone.py                     # the opening of an adventure, with taps alone
    python3 test/cdp.py test/loot.py                      # searching bodies, and what enemies are worth
    python3 test/cdp.py test/arena.py hard 20             # win rates in set fights: story | core | hard | brutal
    python3 test/cdp.py test/play.py rest 1 own core      # a bot plays to an ending: rest | slain | warden

## The story of the journey
The inn on the map, the Crossways, is an adventure like any other: `adventures/crossways.json`, written by `tools/crossways.py`. Six companions live there, and remember everything you do everywhere else. They talk on the road and at long rests, judge how you finish each place, fall out with each other, and leave if you treat them badly. The main story opens up as places on the map are finished: the cellar after three. What `scenes`, `reacts`, `clues` and `more` mean is at the top of `saga.js`. A new built-in adventure should get a line for each ending in `RE`, a clue in `CLUES`, and an entry in `TELL`.

## Licence notice
This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.
The material has been modified. BG Minus 1 is a fan-made tribute. It is not affiliated with or endorsed by Wizards of the Coast, or by the makers or publishers of Baldur's Gate, and uses none of their art, text, characters or places.

## Adventures adapted from other people's work
Six adventures come from the One Page Dungeon Contest (2010 and 2011) and are shared under CC BY-SA 3.0 (creativecommons.org/licenses/by-sa/3.0), as the originals are. Maps, monsters, words and endings were changed for this game.
- `vermin-hollow.json`: "Vermin Hollow" by Rob
- `lost-catacombs.json`: "The Lost Catacombs / Lair of the Red Bandanna Bandits" by Simon Forster
- `goblin-hall.json`: "The Hall of the Goblin Lord" by Iain Jones (CC BY-SA 3.0 US)
- `haunted-shrine.json`: "The Haunted Shrine" by Todd Hughes (2010)
- `swamp-chaos.json`: "Swamp Chaos" by Dennis Filipiak (2011)
- `smugglers-chantry.json`: "Smuggler's Chantry" by DeForest Piper (2010)

One comes from the Cairn Adventure Series and is shared under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0), as the original is. Maps, people, words and endings were changed for this game.
- `twin-lakes.json`: "Trouble in Twin Lakes" by Yochai Gal, edited by Derek B. (cairnrpg.com; text at github.com/yochaigal/cairn). Written by `tools/twinlakes.py`.

Sources for the first six: archive.org/details/1pdc2011 and archive.org/details/1pdc2010. `tools/modules.py` writes the first three files and `tools/modules2.py` the other three, so change those, not the JSON. Anyone sharing a changed version must keep the credit and the licence.
Test them with `python3 test/cdp.py test/modules.py ROUTE 1 core`, where ROUTE is one of vh-clean, vh-fight, lc-quiet, lc-fight, lc-share, gh-banish, gh-bound, gh-slay, gh-home, hs-laid, hs-deep, hs-spared, hs-square, sc-saved, sc-pact, sc-clean, ch-quiet, ch-loud, ch-away, tl-calm, tl-wheel, tl-gate, tl-queen, tl-late. tl-witch fights the witch and stops there. `test/nights.py` checks the clock in Twin Lakes. `test/shots.py` takes pictures of the new maps.
