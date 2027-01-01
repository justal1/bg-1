"""Drive the game in headless Chrome. Usage: python3 test/cdp.py script.py  (script defines async run(p))"""
import asyncio, json, base64, subprocess, sys, tempfile, urllib.request, time, os, importlib.util, shutil
import websockets, socket
def free():
    k = socket.socket(); k.bind(('127.0.0.1', 0)); n = k.getsockname()[1]; k.close(); return n
WEB, DBG = free(), free()  # own ports, so several tests can run at once
CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
class Page:
    def __init__(s, ws): s.ws, s.n, s.wait, s.log = ws, 0, {}, []
    async def pump(s):
        async for m in s.ws:
            m = json.loads(m)
            if 'id' in m: s.wait.pop(m['id']).set_result(m)
            elif m['method'] == 'Runtime.exceptionThrown':
                d = m['params']['exceptionDetails']; s.log.append('EXC ' + str(d.get('exception', {}).get('description', d['text'])))
            elif m['method'] == 'Runtime.consoleAPICalled' and m['params']['type'] in ('error', 'warning'): s.log.append('CON ' + ' '.join(str(a.get('value', a.get('description'))) for a in m['params']['args'])[:600])
            elif m['method'] == 'Log.entryAdded' and m['params']['entry']['level'] == 'error': s.log.append('LOG ' + m['params']['entry']['text'] + ' ' + m['params']['entry'].get('url', ''))
    async def cmd(s, method, **k):
        s.n += 1; f = asyncio.get_running_loop().create_future(); s.wait[s.n] = f
        await s.ws.send(json.dumps({'id': s.n, 'method': method, 'params': k})); r = await f
        if 'error' in r: raise Exception(r['error'])
        return r['result']
    async def js(s, code):
        r = await s.cmd('Runtime.evaluate', expression=code, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r: raise Exception(r['exceptionDetails'].get('exception', {}).get('description'))
        return r['result'].get('value')
    async def shot(s, path):
        r = await s.cmd('Page.captureScreenshot', format='jpeg', quality=85); open(path, 'wb').write(base64.b64decode(r['data']))
    async def size(s, w, h, mobile=False): await s.cmd('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=mobile)
    async def mouse(s, t, x, y, b=0): await s.cmd('Input.dispatchMouseEvent', type=t, x=x, y=y, button='left' if t != 'mouseMoved' else 'none', buttons=b, clickCount=1)
async def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); prof = tempfile.mkdtemp()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(WEB)], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ch = subprocess.Popen([CH, '--headless=new', '--use-angle=metal', f'--remote-debugging-port={DBG}', '--user-data-dir=' + prof, '--window-size=1280,760', '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(60):
            try: t = [x for x in json.load(urllib.request.urlopen(f'http://127.0.0.1:{DBG}/json')) if x['type'] == 'page'][0]; break
            except Exception: time.sleep(.25)
        async with websockets.connect(t['webSocketDebuggerUrl'], max_size=None) as ws:
            p = Page(ws); pump = asyncio.create_task(p.pump())
            for d in ('Runtime', 'Page', 'Log'): await p.cmd(d + '.enable')
            await p.size(1280, 760); await p.cmd('Page.navigate', url=f'http://localhost:{WEB}/{os.environ.get("PAGE","index.html")}'); 
            for _ in range(150):  # ready once the menu is up and the font has arrived
                await asyncio.sleep(.1)
                if await p.js("!!document.body&&(document.body.dataset.s=='menu'||!!window.ED)&&document.fonts.status=='loaded'"): break
            await asyncio.sleep(.5)
            sp = importlib.util.spec_from_file_location('t', sys.argv[1]); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
            try: await m.run(p)
            finally: print('\n'.join(dict.fromkeys(p.log)) or 'no page errors'); pump.cancel()
    finally: ch.terminate(); srv.terminate(); ch.wait(); shutil.rmtree(prof, ignore_errors=True)
asyncio.run(main())
