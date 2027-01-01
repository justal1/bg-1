"""python3 test/cdp.py test/shots.py [old|twin] : pictures of the title shelf and the contest adventures, to $OUT."""
import os
OUT = os.environ.get('OUT', '/tmp')
import sys
OLD = [('vermin-hollow', 'wood', 14, 13, 0), ('vermin-hollow', 'hollow', 32, 13, 0), ('vermin-hollow', 'hollow', 10, 33, 1), ('lost-catacombs', 'cat', 25, 29, 0), ('lost-catacombs', 'cat', 13, 45, 1), ('goblin-hall', 'up', 23, 13, 1), ('goblin-hall', 'low', 31, 7, 1), ('goblin-hall', 'hill', 12, 17, 0)]
NEW = [('haunted-shrine', 'town', 22, 19, 0), ('haunted-shrine', 'shrine', 16, 12, 0), ('haunted-shrine', 'vault', 11, 15, 1), ('swamp-chaos', 'swamp', 18, 47, 1), ('swamp-chaos', 'swamp', 40, 8, 0), ('swamp-chaos', 'shelter', 20, 15, 1), ('smugglers-chantry', 'quay', 25, 20, 0), ('smugglers-chantry', 'hall', 15, 12, 0), ('smugglers-chantry', 'base', 18, 36, 0), ('smugglers-chantry', 'deep', 20, 12, 1)]
TL = [('twin-lakes', 'town', 24, 20, 0), ('twin-lakes', 'inn', 14, 7, 0), ('twin-lakes', 'dunston', 20, 15, 0), ('twin-lakes', 'mill', 24, 16, 0), ('twin-lakes', 'fens', 46, 16, 1), ('twin-lakes', 'fens', 49, 32, 1), ('twin-lakes', 'temple', 23, 36, 1), ('twin-lakes', 'temple', 43, 11, 1), ('twin-lakes', 'temple', 29, 7, 1), ('twin-lakes', 'butcher', 7, 6, 0)]
SPOTS = TL if 'twin' in sys.argv else OLD if 'old' in sys.argv else NEW
async def run(p):
    await p.shot(OUT + '/v0.jpg'); print('shelf', await p.js("[...document.querySelectorAll('.mod h3')].map(h=>h.textContent).join(' | ')"))
    for n, (i, area, x, y, hid) in enumerate([(a, b, c, d, e) for a, b, c, d, e in SPOTS]):
        await p.js(f"UI.create(JSON.parse(JSON.stringify(UI.shelf.find(a=>a.id=='{i}'))));UI.do('n_go');UI.close();G.opt.start=false;for(const f of ['quest:missing','quest:dead'])0;G.enter('{area}',{x},{y});{'G.area.things.forEach((t,i)=>{{if(t.hidden&&!G.st().made[i])G.make(t,i,G.st())}});G.units=[...G.st().units,...G.party];'.replace('{{','{').replace('}}','}') if hid else ''}G.tick=()=>{{}};G.st().seen.fill(1);G.vis.fill(2);G.look=()=>{{}};V.fog(G.vis,0,true);V.zoom=6.5;V.resize();UI.talking=false;document.querySelector('#talk').hidden=true;0")
        import asyncio; await asyncio.sleep(1.1); await p.shot(f'{OUT}/v{n+1}.jpg')
    await p.size(400, 800, True); await p.js("UI.title();0"); await asyncio.sleep(.4); await p.shot(OUT + '/v_phone.jpg')
