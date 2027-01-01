"""python3 test/cdp.py test/glitch.py : how much the picture flickers when the view slides by whole pixels, and how evenly people move."""
import asyncio, os
OUT=os.environ.get('OUT','/tmp')
JS=r"""
window.GL = async (area, x, y, zoom, dbg) => { // slide by exact pixels, line the frames back up, and count pixels that changed
  if (G.areaId != area) { G.enter(area, x, y); } UI.close(); UI.endTalk(); G.paused = true; G.units = G.units.filter(u => G.party.includes(u)); G.party.forEach(u => { u.x = u.y = 2.5; }); for (const [id, f] of V.figs) f.root.visible = false; G.vis.fill(2); V.fog(G.vis, 0, true); V.zoom = zoom; V.resize(); V.mist.forEach(m => m.visible = false);
  const W = innerWidth, H = innerHeight, px = V.zoom * 2 / H, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); const t = V.t, fr = []; const S = V.step;
  for (let i = 0; i < 6; i++) { V.focus.set(x + i * 3 * px * .70711, 0, y - i * 3 * px * .70711); V.t = t; S(0, 0); g.drawImage(V.r.domElement, 0, 0, W, H); fr.push(g.getImageData(0, 0, W, H).data); if (!i) window.RAW = c.toDataURL('image/jpeg', .85); }
  let bad = 0, n = 0; const im = g.createImageData(W, H); for (let yy = 60; yy < H - 60; yy++) for (let xx = 60; xx < W - 80; xx++) { let hi = 0; const a = (yy * W + xx + 15) * 4; for (let i = 1; i < 6; i++) { const b = (yy * W + xx + 15 - i * 3) * 4; hi = Math.max(hi, Math.abs(fr[0][a] - fr[i][b]) + Math.abs(fr[0][a + 1] - fr[i][b + 1]) + Math.abs(fr[0][a + 2] - fr[i][b + 2])); } n++; const k = (yy * W + xx) * 4; im.data[k] = Math.min(255, hi * 3); im.data[k + 1] = fr[0][a + 1] / 3; im.data[k + 2] = fr[0][a + 2] / 3; im.data[k + 3] = 255; if (hi > 40) bad++; } g.putImageData(im, 0, 0); return [bad / n * 100, c.toDataURL('image/jpeg', .85)];
};"""
async def run(p):
    import base64
    await p.js(JS+"UI.create(JSON.parse(JSON.stringify(UI.first)));UI.do('n_go');requestAnimationFrame=()=>0;0"); await asyncio.sleep(.3)
    for n,a in dict(house="'fen',11,6,5",fen="'fen',24,20,8",barrow="'barrow',20,13,8",inn="'inn',12,9,8").items():
        r=await p.js(f"GL({a})"); open(f'{OUT}/g_{n}.jpg','wb').write(base64.b64decode(r[1].split(',')[1])); print(f'{n}: {r[0]:.2f}% of pixels flicker'); open(f'{OUT}/gs_{n}.jpg','wb').write(base64.b64decode((await p.js('RAW')).split(',')[1]))
