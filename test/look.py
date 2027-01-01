import os
OUT=os.environ.get('OUT','/tmp')
async def run(p):
    import asyncio
    await asyncio.sleep(1); await p.shot(OUT+'/1menu.jpg')
    await p.js("UI.create(JSON.parse(JSON.stringify(UI.first)));0"); await asyncio.sleep(.5); await p.shot(OUT+'/2new.jpg')
    await p.js("UI.do('n_go');0"); await asyncio.sleep(1.6); await p.js("UI.close();0"); await asyncio.sleep(1); await p.shot(OUT+'/3inn.jpg')
    print(await p.js("G.effects('join:hob,join:bryn,join:corvane'); G.enter('fen',8,8); UI.close(); G.party.length")); await asyncio.sleep(2); await p.shot(OUT+'/4fen.jpg')
    print(await p.js("G.effects('join:wynn');G.party.forEach((u,i)=>{u.x=22.5+i%3;u.y=18.5+(i/3|0);u.order=null});UI.close();V.focus.set(24,0,20);0")); await asyncio.sleep(2); await p.shot(OUT+'/5fight.jpg'); print(await p.js("JSON.stringify([G.combat,G.paused,G.units.filter(u=>u.awake).map(u=>u.name)])"))
    await p.js("UI.close();UI.endTalk();UI.pause(false);0"); await asyncio.sleep(5); await p.shot(OUT+'/6fight.jpg'); print(await p.js("G.log.slice(-14).map(x=>x[0]).join('\\n')"))
    await p.js("G.units.forEach(u=>{if(u.side=='foe')R.die(u)});G.enter('barrow',20,13);G.vis.fill(2);G.st().seen.fill(1);UI.close();0"); await asyncio.sleep(1.5); await p.shot(OUT+'/7barrow.jpg')
