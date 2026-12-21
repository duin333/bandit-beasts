import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { spawnIsolatedServer } from '../apps/server/test/e2e/harness';
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from './render-map-thumbs.mjs';

const phase = process.argv[2];
const renderer = process.argv[3] ?? 'auto';
assert.ok(phase === 'before' || phase === 'after');
const output = path.resolve('docs/review/G03-input-ground');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-input-ground-'));
fs.mkdirSync(output, { recursive: true });
let server: Awaited<ReturnType<typeof spawnIsolatedServer>> | undefined;
let web, chrome, cdp: Awaited<ReturnType<typeof connectCdp>>;
const checks: Record<string, boolean> = {};
const frames = [];
let pointerLock = {};

async function wait(expression: string, label: string, timeout = 25000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await cdp.evalJs(expression).catch(() => false)) return true;
    await delay(120);
  }
  console.log(`Timeout: ${label}`);
  return false;
}

async function capture(name: string) {
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(output, `${phase}-${renderer}-${name}.png`), Buffer.from(shot.data, 'base64'));
}

async function center(selector: string) {
  const p = await cdp.evalJs(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    const box = el?.getBoundingClientRect();
    if (!box?.width || !box.height) return null;
    const x = box.x + box.width * .5, y = box.y + box.height * .5;
    return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
  })()`);
  assert.ok(p, `${selector} must be visible and hit-testable`);
  return p;
}

async function click(selector: string) {
  const p = await center(selector);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...p });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...p });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...p });
}

async function key(code: string, ms: number) {
  const params = { code, key: code === 'Space' ? ' ' : code.slice(-1).toLowerCase() };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  try { await delay(ms); }
  finally { await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params }); }
}

async function touchStart(selector: string, up = 0) {
  const p = await center(selector);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y - up, id: 1 }] });
}

const touchEnd = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const me = '__gs.latest?.players.find(p => p.id === __gs.myId)';
const playing = `Boolean(!document.querySelector('#hud').classList.contains('hidden') && ${me})`;
const since = async () => cdp.evalJs('__sentInputs.length');
async function confirmAugment(checkPause = false) {
  if (phase === 'before') return;
  assert.ok(await wait("Boolean(document.querySelector('#vote:not(.hidden) .vcard'))", 'starting augment vote'));
  if (checkPause) {
    const from = await since();
    await key('KeyW', 450);
    checks.augmentPause = await cdp.evalJs(`!__sentInputs.slice(${from}).some(i => i.mx || i.mz)`);
    await capture('augment');
  }
  await click('#vote .vcard');
  assert.ok(await wait("document.querySelector('#vote').classList.contains('hidden')", 'augment vote closes'));
}

try {
  server = await spawnIsolatedServer({ BIGUPDATE_VIETNAM: '1', NO_START_AUG: phase === 'before' ? '1' : '', REPLAY_OFF: '1' });
  web = await startStaticServer(path.resolve('apps/web/dist'));
  chrome = await launchChrome(findChrome(), profile, { hardware: true });
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('bb.name', 'Controls review');
    localStorage.setItem('bb.lang', 'vi');
    localStorage.setItem('bb.settings', JSON.stringify({ quality: 'low', dynamicRes: false, grading: false, bloom: false }));
    window.__sentInputs = [];
    window.__lookRequests = [];
    window.__lookEvents = [];
    for (const type of ['pointerdown', 'click', 'pointerlockerror', 'pointerlockchange']) {
      document.addEventListener(type, event => {
        if (type.startsWith('pointerlock') || event.target.closest?.('#clickToPlay')) {
          __lookEvents.push({ type, active: navigator.userActivation.isActive, trusted: event.isTrusted });
        }
      }, true);
    }
    const requestLook = HTMLCanvasElement.prototype.requestPointerLock;
    if (requestLook) HTMLCanvasElement.prototype.requestPointerLock = function(...args) {
      const attempt = { active: navigator.userActivation.isActive, result: 'pending' };
      __lookRequests.push(attempt);
      try {
        const request = requestLook.apply(this, args);
        request?.then(() => { attempt.result = 'locked'; }, error => { attempt.result = error.name + ': ' + error.message; });
        return request;
      } catch (error) {
        attempt.result = error.name + ': ' + error.message;
        throw error;
      }
    };
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function(data) {
      if (typeof data === 'string') {
        const packet = JSON.parse(data);
        if (packet.t === 'inputs') __sentInputs.push(...packet.l);
      }
      return send.call(this, data);
    };
    const gamepads = Navigator.prototype.getGamepads;
    Navigator.prototype.getGamepads = function() {
      if (window.__denyGamepad) throw new DOMException('Gamepad access denied by fixture', 'SecurityError');
      return gamepads?.call(this) ?? [];
    };
    if (new URLSearchParams(location.search).has('nativeFixture')) {
      const plugins = {
        App: { addListener: 'callback', removeListener: 'promise' },
        Network: { addListener: 'callback', removeListener: 'promise' },
        SplashScreen: { hide: 'promise' }, StatusBar: { hide: 'promise', setStyle: 'promise', setOverlaysWebView: 'promise' },
        ScreenOrientation: { lock: 'promise' }, Haptics: { impact: 'promise', notification: 'promise' },
      };
      window.CapacitorCustomPlatform = { name: 'android' };
      window.Capacitor = {
        PluginHeaders: Object.entries(plugins).map(([name, methods]) => ({ name, methods: Object.entries(methods).map(([name, rtype]) => ({ name, rtype })) })),
        nativePromise: async () => ({}),
        nativeCallback: async (plugin, _method, { eventName }, callback) => {
          if (plugin === 'App' && eventName === 'backButton') window.__nativeBack = callback;
          return eventName;
        },
      };
    }
  ` });
  const url = new URL(`http://127.0.0.1:${web.port}/`);
  url.searchParams.set('server', server.wsUrl);
  url.searchParams.set('renderer', renderer);
  await cdp.send('Page.navigate', { url: url.href });
  await cdp.send('Page.bringToFront');
  assert.ok(await wait("Boolean(window.__gs && window.__BB_RENDER_INFO?.ready && document.body.classList.contains('ready'))", 'load game', 90000));
  await click('[data-practice]');
  assert.ok(await wait(playing, 'join practice'));
  await confirmAugment(true);
  await capture('desktop');

  try {
    await click('#clickToPlay');
    checks.camera = await wait(`__lookRequests.some(attempt => attempt.active) && document.pointerLockElement instanceof HTMLCanvasElement && document.querySelector('#game').contains(document.pointerLockElement)`, 'camera button locks the render canvas', 4000);
    pointerLock = await cdp.evalJs('({ locked: document.pointerLockElement instanceof HTMLCanvasElement, attempts: __lookRequests, events: __lookEvents, focus: document.hasFocus() })');
  } catch { checks.camera = false; }
  console.log('Camera button:', pointerLock);
  const initial = await cdp.evalJs(`${me}.p`);
  let start = await since();
  await key('KeyW', 1250);
  checks.keyboard = await wait(`__sentInputs.slice(${start}).some(i => Math.hypot(i.mx, i.mz) > 0.5) && Math.hypot(${me}.p[0] - ${initial[0]}, ${me}.p[2] - ${initial[2]}) > 0.4`, 'keyboard movement and server position', 4000);
  start = await since();
  await key('Space', 110);
  checks.jump = await wait(`__sentInputs.slice(${start}).some(i => i.jp || i.jump)`, 'jump packet', 3000);

  // Switch the live game to a touch viewport, preserving the WebSocket and match.
  await cdp.evalJs('document.exitPointerLock?.()');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  assert.ok(await wait("document.body.classList.contains('ui-mobile') && !document.querySelector('#touch').classList.contains('hidden')", 'mobile HUD'));
  await capture('mobile');
  start = await since();
  await touchStart('#stick', 26);
  await delay(800);
  await touchEnd();
  checks.joystick = await wait(`__sentInputs.slice(${start}).some(i => Math.hypot(i.mx, i.mz) > 0.2)`, 'joystick packet', 3000);
  checks.release = await wait('__sentInputs.slice(-2).every(i => !i.mx && !i.mz)', 'joystick release', 3000);
  for (const [button, field] of [['jump', 'jp'], ['punch', 'pp'], ['grab', 'gp'], ['dive', 'dp'], ['interact', 'interact']]) {
    start = await since();
    await touchStart(`#touch [data-k="${button}"]`);
    await delay(250);
    await touchEnd();
    checks[`touch-${button}`] = await wait(`__sentInputs.slice(${start}).some(i => i[${JSON.stringify(field)}])`, button, 3000);
  }
  await click('#hudSet');
  assert.ok(await wait("!document.querySelector('#mset').classList.contains('hidden')", 'open match settings'));
  await click('#msetClose');
  start = await since();
  await touchStart('#stick', 26);
  await delay(600);
  await touchEnd();
  checks.settings = await wait(`__sentInputs.slice(${start}).some(i => Math.hypot(i.mx, i.mz) > 0.2)`, 'controls after settings', 3000);
  await click('#hudSet');
  await click('#msetLeave');
  assert.ok(await wait("!document.querySelector('#title').classList.contains('hidden')", 'leave practice'));

  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  for (const [map, pos, look] of [
    ['harbor_sunset', [0, 8, 16], [0, 0, 0]],
    ['ha_long_bay', [0, 8, 12], [0, 2, -5]],
    ['fansipan_peak', [0, 12, 24], [0, 2, -4]],
    ['landmark_81', [0, 9, 17], [0, 1, -2]],
  ]) {
    const frame = await cdp.evalJs(`(async () => {
      const game = window.__gs;
      const style = document.createElement('style');
      style.textContent = 'body > :not(#game):not(script):not(style) { visibility: hidden !important; }';
      document.head.append(style);
      game.setShowcase(false);
      game.orbit = true;
      window.__cam = ${JSON.stringify({ p: pos, l: look })};
      game.buildMap(window.__MAPS['${map}']);
      game.setNight(${map === 'landmark_81'});
      await game.mapAssetsReady;
      await new Promise(r => setTimeout(r, 700));
      game.reviewClock = 10;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const ground = new Map();
      game.mapGroup.traverse(o => { const mat = o.material; if (mat?.name.startsWith('bb-g-')) ground.set(mat.name, [mat.type, Boolean(mat.colorNode)]); });
      const { calls, drawCalls, triangles } = game.renderer.info.render;
      return { map: '${map}', backend: window.__BB_RENDER_INFO.backend, drawCalls: drawCalls ?? calls, triangles, ground: Object.fromEntries(ground) };
    })()`);
    frames.push(frame);
    await capture(map);
    console.log(map, frame.backend, frame.drawCalls, frame.triangles);
  }

  url.searchParams.set('nativeFixture', '1');
  await cdp.send('Page.navigate', { url: url.href });
  assert.ok(await wait("Boolean(window.__nativeBack && window.__gs && window.__BB_RENDER_INFO?.ready && document.body.classList.contains('ready'))", 'load native bridge fixture', 90000));
  await cdp.evalJs('window.__denyGamepad = true');
  await click('[data-practice]');
  assert.ok(await wait(playing, 'join with restricted Gamepad API'));
  await confirmAugment();
  start = await since();
  await key('KeyW', 700);
  checks.restrictedGamepad = await wait(`__sentInputs.slice(${start}).some(i => Math.hypot(i.mx, i.mz) > 0.2)`, 'movement with Gamepad denied', 3000);
  await click('#hudSet');
  assert.ok(await wait("!document.querySelector('#mset').classList.contains('hidden')", 'open settings before Android Back'));
  await cdp.evalJs('window.__nativeBack({ canGoBack: false })');
  assert.ok(await wait("document.querySelector('#mset').classList.contains('hidden')", 'Android Back closes settings'));
  start = await since();
  await key('KeyW', 650);
  checks.nativeBack = await wait(`__sentInputs.slice(${start}).some(i => Math.hypot(i.mx, i.mz) > 0.2)`, 'movement after Android Back', 3000);

  const shaderError = /Invalid (?:CommandBuffer|BindGroup)|Shader Error|WGSL error|ValidationError|Error while parsing (?:WGSL|GLSL)/i;
  const errors = cdp.events.filter(({ method, params }) => method === 'Runtime.exceptionThrown' ||
    (method === 'Log.entryAdded' && shaderError.test(params.entry.text)) ||
    (method === 'Runtime.consoleAPICalled' && params.args.some(arg => shaderError.test(arg.value ?? arg.description ?? ''))));
  fs.writeFileSync(path.join(output, `${phase}-${renderer}.json`), JSON.stringify({ checks, pointerLock, frames, errors }, null, 2) + '\n');
  console.log(checks);
  if (phase === 'after') {
    assert.deepEqual(Object.entries(checks).filter(([, ok]) => !ok), []);
    assert.deepEqual(errors, []);
    for (const frame of frames) {
      assert.ok(frame.drawCalls > 0 && frame.triangles > 0 && Object.keys(frame.ground).length > 0);
      if (frame.backend !== 'legacy') assert.ok(Object.values(frame.ground).every(value => value[1]));
    }
  }
} finally {
  cdp?.ws.close();
  chrome?.proc.kill('SIGKILL');
  chrome?.proc.stdout?.destroy();
  chrome?.proc.stderr?.destroy();
  web?.server.close();
  web?.server.closeAllConnections();
  await server?.close();
  await removeDirRobust(profile);
}
