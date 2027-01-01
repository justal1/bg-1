"""python3 test/cdp.py test/phone.py : plays the opening of an adventure with nothing but taps, upright and sideways."""
import asyncio, os
OUT=os.environ.get('OUT','/tmp')
async def run(p):
    ok=lambda c,m: print(('ok   ' if c else 'FAIL ')+m); js=p.js
    async def touch(t,*pts): await p.cmd('Input.dispatchTouchEvent',type=t,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(pts)])
    async def tap(x,y): await touch('touchStart',(x,y)); await asyncio.sleep(.05); await touch('touchEnd'); await asyncio.sleep(.25)
    async def el(e):
        r=await js(f"(()=>{{const q=({e});if(!q)return null;q.scrollIntoView({{block:'nearest'}});const r=q.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}})()")
        if r: await tap(*r)
        else: print('     not on screen:',e[:90])
    async def wait(c,n=80):
        for _ in range(n):
            if await js(c): return True
            await asyncio.sleep(.1)
        return False
    btn=lambda t,w='':f"[...document.querySelectorAll('{w}button')].find(b=>b.textContent.trim().startsWith({t!r})&&b.offsetParent)"
    await p.size(390,780,True); await p.cmd('Emulation.setTouchEmulationEnabled',enabled=True,maxTouchPoints=5); await js("V.resize();G.opt.start=false;0"); await asyncio.sleep(.3)
    await el("[...document.querySelectorAll('.mod')].find(m=>m.textContent.includes('Vermin Hollow')).querySelector('button')"); ok(await js("UI.open")=='new','tap Play'); await p.shot(OUT+'/ph1.jpg'); await el(btn('Start at')); await el(btn('Begin')); ok(await wait("document.body.dataset.s=='play'&&!UI.open"),'make a character and begin'); await asyncio.sleep(1)
    await tap(*await js("V.screen(...(u=>[u.x,u.y,.6])(G.units.find(u=>u.person=='tobin')))")); ok(await js('innerWidth/innerHeight*V.zoom*2')>10,'an upright phone shows more than ten tiles across'); ok(await wait("UI.talking"),'tap a person to talk'); await p.shot(OUT+'/ph2.jpg'); await el(btn('"Come with us','#talk ')); await el(btn('"Good','#talk ')); ok(await js("G.party.length")==2,'a companion joins')
    await el("document.querySelector('[data-por=\"1\"]')"); ok(await js("G.sel.length==1&&G.byId(G.sel[0]).person=='tobin'"),'tap a portrait to pick one person'); await asyncio.sleep(.3); await el(btn('Everyone','#acts ')); ok(await js("G.sel.length")==2,'tap Everyone to pick the party again')
    q=await js("G.party.map(u=>[u.x,u.y])"); await js("UI.close();0"); c=await js("V.screen(12.5,14.5)"); await tap(*c); await asyncio.sleep(1.8); r=await js("G.party.map(u=>[u.x,u.y])"); ok(all(a!=b for a,b in zip(q,r)),'tap the ground and everyone walks')
    z=await js("V.zoom"); await touch('touchStart',(150,350),(240,350)); await touch('touchMove',(110,350),(290,350)); await touch('touchMove',(80,350),(320,350)); await touch('touchEnd'); await asyncio.sleep(.2); ok(await js("V.zoom")<z,'pinch to zoom')
    for n in ('Inventory','Character','Tactics','Journal'):
        await el(btn(n,'#tools ')); fit=await js("UI.open&&document.querySelector('.sheet').scrollWidth<=document.querySelector('.sheet').clientWidth+1"); ok(fit,n+' opens and fits'); await el("document.querySelector('#panel .x')")
    await js("(()=>{const L=G.lead(),f=R.makeMonster('wolf');Object.assign(f,{x:L.x+3,y:L.y,awake:true});f.hp=f.maxhp=40;f.atks=[{n:'Nip',hit:0,dmg:'1',dt:'piercing'}];G.units.push(f);window.wf=f;G.follow=true})();0"); await asyncio.sleep(.6); await js("UI.close();0")
    await el(btn('Pause')); ok(await js("G.paused"),'tap Pause in a fight'); await el(btn('Everyone','#acts ')) if await js("G.sel.length<2") else None; await tap(*await js("V.screen(wf.x,wf.y,.6)")); ok(await js("G.party.every(u=>u.order?.k=='atk')"),'tap an enemy and everyone attacks'); await p.shot(OUT+'/ph3.jpg'); await el(btn('Resume')); h=await wait("wf.hp<40",150); ok(h,'and they do')
    await js("UI.pause(false);R.die(wf);UI.close();0")
    await p.size(780,390,True); await js("V.resize();0"); await asyncio.sleep(.6); await p.shot(OUT+'/ph4.jpg'); bad=await js("[...document.querySelectorAll('#hud button')].filter(b=>b.offsetParent).filter(b=>{const r=b.getBoundingClientRect();return r.right>innerWidth+1||r.left<-1||r.top<-1}).map(b=>b.textContent)"); ok(not bad,f'sideways, buttons stay on screen {bad or ""}'); print('     space left for the world sideways:',await js("Math.round((document.querySelector('#bar').getBoundingClientRect().top-document.querySelector('#tools').getBoundingClientRect().bottom)/innerHeight*100)+'%'"))
    small=await js("[...document.querySelectorAll('#hud button')].filter(b=>b.offsetParent).map(b=>[b.textContent.slice(0,18),Math.round(b.getBoundingClientRect().height)]).filter(b=>b[1]<32)"); print('     buttons under 32 px tall:',small)
    await js("UI.title();0"); await asyncio.sleep(.3); await p.shot(OUT+'/ph5.jpg')
