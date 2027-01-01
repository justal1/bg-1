"""PAGE=editor.html python3 test/cdp.py test/editor.py : makes an adventure with real mouse and keyboard events, then plays it."""
import asyncio, os
OUT=os.environ.get('OUT','/tmp')
async def run(p):
    async def click(sel):
        x=await p.js(f"(()=>{{const e={sel};if(!e)return null;e.scrollIntoView({{block:'center'}});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}})()")
        assert x,sel
        await p.mouse('mousePressed',*x,1); await p.mouse('mouseReleased',*x); await asyncio.sleep(.08)
    q=lambda s:f"document.querySelector({s!r})"; btn=lambda t:f"[...document.querySelectorAll('button')].find(b=>b.textContent.trim()=={t!r}&&b.offsetParent)"
    async def tile(x,y):
        r=await p.js("(()=>{const r=document.querySelector('#cv').getBoundingClientRect();return [r.left,r.top,r.width/ED.A.areas[document.querySelector('#mapsel').value].rows[0].length]})()"); return r[0]+(x+.5)*r[2], r[1]+(y+.5)*r[2]
    async def typ(s): await p.cmd('Input.insertText',text=s); await asyncio.sleep(.05)
    ok=lambda c,m: print(('ok   ' if c else 'FAIL ')+m)
    await p.js("localStorage.clear();ED.E.blank();0"); await p.shot(OUT+'/e1.jpg')
    await click(btn('Deep water')); a=await tile(6,15); b=await tile(10,15); await p.mouse('mousePressed',*a,1); await p.mouse('mouseMoved',*b,1); await p.cmd('Input.dispatchMouseEvent',type='mouseMoved',x=b[0],y=b[1],button='left',buttons=1); await p.mouse('mouseReleased',*b); ok('~~~~~' in await p.js("ED.A.areas.start.rows[15]"),'paint ground without gaps')
    await click(btn('Undo')); ok('~' not in await p.js("ED.A.areas.start.rows[15]"),'undo'); await click(btn('Redo')); ok('~' in await p.js("ED.A.areas.start.rows[15]"),'redo')
    await click(btn('Chest')); c=await tile(8,10); await p.mouse('mousePressed',*c,1); await p.mouse('mouseReleased',*c); await asyncio.sleep(.1); ok(await p.js("ED.A.areas.start.things.at(-1).k")=='chest','place a chest'); await p.shot(OUT+'/e2.jpg')
    await click(btn('People')); await click(btn('New person')); await typ('Old Tom'); await click(btn('Create')); ok(await p.js("ED.A.people.oldtom?.name")=='Old Tom','new person')
    await click(btn('Conversations')); await click(btn('New conversation')); await typ('Tom talk'); await click(btn('Create')); await click("document.querySelector('[data-p$=\"/say/0/do\"]').nextElementSibling"); await p.js("(()=>{const s=document.querySelector('#h_k');s.value=5;s.dispatchEvent(new Event('change',{bubbles:true}))})();0"); await click(q('#h_v')); await typ('75'); await click(btn('Add')) if False else await click(q('[data-e=helpadd]')); ok(await p.js("ED.A.talks.tomtalk.nodes.hello.say[0].do")=='xp:75','effect helper: '+str(await p.js("ED.A.talks.tomtalk.nodes.hello.say[0].do")))
    await p.shot(OUT+'/e3.jpg'); await p.js("ED.A.talks.tomtalk.nodes.hello.say[0].to='nowhere';ED.E.check();0"); ok('nowhere' in await p.js("document.querySelector('#body').textContent"),'checker explains a broken reply'); await p.js("delete ED.A.talks.tomtalk.nodes.hello.say[0].to;ED.E.shut();0")
    await click(btn('Story')); await click(btn('Add a night')); await p.js("(()=>{const s=document.querySelector('[data-p=\"nights/0/say\"]');s.value='A bell rings.';s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))})();0"); ok(await p.js("ED.A.nights?.[0]?.n==1&&ED.A.nights[0].say=='A bell rings.'"),'something can be set to happen at night')
    await p.size(400,800); await asyncio.sleep(.2); ok(await p.js("document.documentElement.scrollWidth<=400"),'fits a phone: '+str(await p.js("document.documentElement.scrollWidth"))); await p.size(1280,760)
    await p.js("ED.E.play();0"); await asyncio.sleep(2.5); ok(await p.js("UI.open")=='new','play it opens the game'); await p.js("UI.do('n_go');UI.close();0"); await asyncio.sleep(1); ok(await p.js("G.adv.people.oldtom.name=='Old Tom'&&G.areaId=='start'&&G.party.length==1"),'the made adventure is running'); await p.shot(OUT+'/e4.jpg')
