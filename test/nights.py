"""python3 test/cdp.py test/nights.py : the clock in Trouble in Twin Lakes: saves, people taken and found again, and time passing while the party is away."""
async def run(p):
    js = p.js; n = [0]
    def ok(v, what): print('ok  ' if v else 'FAIL', what)
    await js("requestAnimationFrame=()=>0;window.OWN=true;window.BEGIN=()=>{UI.create(JSON.parse(JSON.stringify(UI.shelf.find(a=>a.id=='twin-lakes'))));UI.do('n_go');UI.close();G.opt.start=false};BEGIN();0")
    T = lambda c: js(f"!!Story.test('{c}',G)")
    ok(await js("G.nights===0"), 'no nights yet'); await js("G.rest(false);0"); ok(await js("G.nights===0"), 'a short rest does not pass a night'); await js("UI.close();G.rest(true);0"); ok(await js("G.nights==1&&/In the night/.test(document.body.innerText)"), 'the first long rest does, and says what happened')
    await js("UI.close();G.rest(true);0"); ok(await T('nictaken') and await js("!G.units.some(u=>u.person=='nicolas')"), 'on the second night the traveller is taken'); ok(await T('nights>=2'), 'the clock can be used as a condition')
    await js("UI.close();G.save('quick');G.nights=0;G.load('quick');0"); ok(await js("G.nights==2"), 'the clock is saved'); 
    await js("UI.close();G.enter('temple',44,8,true);0"); ok(await js("G.units.some(u=>u.person=='nicolas')"), 'he is in the temple'); await js("UI.startTalk?.('nicolas');0")
    await js("UI.endTalk?.();UI.close();G.talk?.('nicolas');0"); await js("G.effects('set:saved,set:nicsafe,join:nicolas');0"); ok(await js("G.party.some(u=>u.person=='nicolas')&&G.units.filter(u=>u.person=='nicolas').length==1"), 'and can be cut down, and join')
    await js("UI.close();G.combat=false;G.enter('mill',23,30,true);G.rest(true);0"); ok(await T('gate'), 'on the third night the gate opens'); ok(await js("!G.units.some(u=>u.person=='jandy')"), 'and the tithe man is gone'); await js("UI.close();G.rest(true);UI.close();G.rest(true);0"); ok(not await T('reborn'), 'with a rescue made, the queen is not reborn on the fifth')
    await js("BEGIN();G.effects('join:nicolas,set:nicsafe');G.rest(true);UI.close();G.rest(true);0"); ok(await T('franztaken') and await js("G.party.some(u=>u.person=='nicolas')"), 'with the traveller in the party, somebody else is taken'); await js("UI.close();G.enter('chandler',6,6,true);0"); ok(await js("!G.units.some(u=>u.person=='franz')"), 'and his shop is empty')
    await js("BEGIN();G.effects('set:vukdead,set:gatesafe');for(let i=0;i<6;i++){UI.close();G.rest(true)}0"); ok(not await T('nictaken') and not await T('gate') and not await T('reborn'), 'when both things are settled, nights are only nights')
    import asyncio
    await js("document.querySelector('.trip .go').click();UI.do('n_more');UI.do('n_go');G.arrive('twin-lakes');UI.close();0"); ok(await js("G.adv.id=='twin-lakes'&&!!G.camp&&G.nights==0"), 'on the Journey, the town starts on its first day'); ok('Time will pass' in await js("(UI.close(),UI.view('menu2'),document.querySelector('#body').innerText)"), 'leaving warns that time will pass')
    await js("UI.close();UI.do('r_leave');G.camp.day+=3;G.arrive('twin-lakes');0"); ok(await js("G.nights==3&&/In the night/.test(document.body.innerText)") and await T('gate') and await T('nictaken'), 'three days away is three nights here')
