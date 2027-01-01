"""python3 test/cdp.py test/glitch2.py [things|walk] : flicker on every prop and creature close up; then fog, heading and light changes while a party walks."""
import asyncio, os, sys, base64, json
OUT=os.environ.get('OUT','/tmp')
THINGS=r"""(async()=>{
  const a=Story.blank(),rows=Array.from({length:40},()=>'.'.repeat(40)),things=[],names={};let n=0;const put=(t,nm)=>{const x=3+(n%9)*4,y=3+Math.floor(n/9)*5;n++;things.push({...t,x,y});names[nm]=[x+.5,y+.5]};
  for(const p in Story.PROPS)put({k:'prop',p,w:p=='house'?3:undefined,h:p=='house'?3:undefined},p);put({k:'chest'},'chest');for(const m in SRD.MONSTERS)put({k:'mon',m},m);
  a.areas.start={name:'x',mood:'day',rows,things};a.start={area:'start',x:1,y:38};a.intro=null;const H=['fighter','rogue','cleric','wizard'].map((c,i)=>R.makeChar({name:c,cls:c,level:3,race:['human','halfling','hilldwarf','highelf'][i],look:{skin:'#d9a27c',hair:'#6b4023',hairstyle:['long','curly','braids','bun'][i],cloth:'#3f6b5d',cloak:i==1?'#333a2c':undefined,beard:i==0}}));
  G.begin(a,H);UI.close();H.forEach((u,i)=>{u.x=4.5+i*4;u.y=35.5;u.ang=.9;names['hero '+u.cls]=[u.x,u.y]});G.units.forEach(u=>{u.ang=.9});G.vis.fill(2);V.fog(G.vis,0,true);G.paused=true;V.t=5;for(let i=0;i<40;i++)G.draw(0,.1);V.zoom=5;V.resize();
  const W=innerWidth,Hh=innerHeight,px=V.zoom*2/Hh,c=document.createElement('canvas');c.width=W;c.height=Hh;const g=c.getContext('2d',{willReadFrequently:true}),res=[],pics=[];
  for(const [nm,[x,y]] of Object.entries(names)){const fr=[],s=150,X=(W-s)>>1,Y=((Hh-s)>>1)-25;for(let i=0;i<5;i++){V.focus.set(x+i*px*.70711,0,y-i*px*.70711);V.step(0,0);g.drawImage(V.r.domElement,X+ -i,Y,s+8,s,0,0,s+8,s);fr.push(g.getImageData(0,0,s,s).data)}
    let bad=0;for(let k=0;k<fr[0].length;k+=4){let h=0;for(let i=1;i<5;i++)h=Math.max(h,Math.abs(fr[0][k]-fr[i][k])+Math.abs(fr[0][k+1]-fr[i][k+1])+Math.abs(fr[0][k+2]-fr[i][k+2]));if(h>60)bad++}res.push([nm,bad]);}
  res.sort((a,b)=>b[1]-a[1]);V.focus.set(names['hero rogue'][0]+1,0,names['hero rogue'][1]);V.zoom=3.5;V.resize();V.step(0,0);return JSON.stringify([res,V.r.domElement.toDataURL('image/jpeg',.9)])})()"""
WALK=r"""(async()=>{
  const out={};UI.create(JSON.parse(JSON.stringify(UI.first)));UI.do('n_go');UI.close();G.effects('join:hob,join:bryn,join:corvane');G.enter('fen',8,8);UI.close();G.units=G.units.filter(u=>u.side=='party');G.area.things.forEach((t,i)=>G.st().fired[i]=1);V.zoom=8;V.resize();
  const many=[R.makeChar({name:'E',cls:'fighter',level:3}),R.makeChar({name:'F',cls:'rogue',level:3})];many.forEach((u,i)=>{u.side='party';u.x=9.5+i;u.y=11.5;G.party.push(u);G.units.push(u)});
  const lum=[],turn=[],base=[];let vt=0,flips=0,pop=0,snapT=0,back=0;const hist=G.vis.map(()=>0),last={},li=V.pool.map(()=>0);G.moveTo(G.party,24.5,18.5);let prev=Uint8Array.from(G.vis),lastChange=new Float32Array(prev.length).fill(-9);const t0=V.t;let maxTurn=0,turns=0,frames=0,rev=0,step=[];G.follow=true;
  for(let f=0;f<60*9;f++){const dt=1/60;const p0=G.party.map(u=>[u.x,u.y,u.ang]);G.tick(dt);if(UI.talking)UI.endTalk();if(UI.open)UI.close();const c=G.party.reduce((s,u)=>[s[0]+u.x/6,s[1]+u.y/6],[0,0]);V.focus.x+=(c[0]-V.focus.x)*.05;V.focus.z+=(c[1]-V.focus.z)*.05;G.draw(dt,dt);V.step(dt,dt);
    for(let i=0;i<prev.length;i++)if(prev[i]!=G.vis[i]){if(f/60-lastChange[i]<1.2)flips++;lastChange[i]=f/60}prev=Uint8Array.from(G.vis);V.pool.forEach((p,i)=>{if(Math.abs(p.intensity-li[i])>1&&f>30)pop++;li[i]=p.intensity});
    G.party.forEach((u,i)=>{const d=Math.hypot(u.x-p0[i][0],u.y-p0[i][1]);if(u.moving){frames++;let a=u.ang-p0[i][2];a=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));if(a>.6)turns++;if(d<.02)back++;if(d>.1)snapT++}})}
  return JSON.stringify({'tiles whose sight flipped twice within 1.2 s':flips,'light jumps':pop,'sharp turns':turns,'walking frames barely moving':back,'walking frames jumping':snapT,frames,'arrived (of 6)':G.party.filter(u=>!u.order&&Math.hypot(u.x-24.5,u.y-18.5)<3).length,'closest pair at the end':Math.min(...G.party.flatMap((a,i)=>G.party.slice(i+1).map(b=>dist(a,b)))).toFixed(2)})})()"""
async def run(p):
    w=(sys.argv[2:]+['things'])[0]; await p.js("requestAnimationFrame=()=>0;0")
    if w=='walk': print(json.dumps(json.loads(await p.js(WALK)),indent=1)); return
    r,pic=json.loads(await p.js(THINGS)); open(OUT+'/things.jpg','wb').write(base64.b64decode(pic.split(',')[1])); print('flickering pixels:',', '.join(f'{a} {b}' for a,b in r if b>12)); print('clean:',sum(b<=12 for a,b in r),'of',len(r))
