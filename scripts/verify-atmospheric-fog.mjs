import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from './render-map-thumbs.mjs';

const cases = [
  ['ha-long-mist', 'ha_long_bay', [0, 16, 33], [0, 2, -3], false],
  ['cai-rang-dawn', 'cai_rang_market', [0, 15, 30], [0, 1, -4], false],
  ['fansipan-snow', 'fansipan_peak', [0, 16, 31], [0, 2, -4], false],
  ['hoi-an-night', 'hoi_an_lantern', [0, 16, 28], [0, 1, -2], true],
  ['ben-thanh-day', 'ben_thanh_hall', [0, 17, 28], [0, 1, -2], false],
  ['landmark-indoor', 'landmark_81', [0, 9, 17], [0, 1, -2], true],
  ['ha-long-event', 'ha_long_bay', [0, 8, 12], [0, 2, -5], false, true],
  ['ha-long-recovered', 'ha_long_bay', [0, 8, 12], [0, 2, -5], false],
];
const phase = process.argv[2];
assert.ok(['before', 'after'].includes(phase), 'Usage: node scripts/verify-atmospheric-fog.mjs before|after [renderer]');
const renderer = process.argv[3] ?? 'auto';
if (phase === 'after') cases.splice(3, 0, ['golden-bridge-wind', 'golden_bridge', [0, 13, 28], [0, 2, -4], false]);
const output = path.resolve('docs/review/G02-atmospheric-fog');
fs.mkdirSync(output, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-fog-'));
let chrome, cdp, web;
try {
  web = await startStaticServer(path.resolve('apps/web/dist'));
  chrome = await launchChrome(findChrome(), profile, { hardware: true });
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('bb.settings', JSON.stringify({ quality:'low', dynamicRes:false, bloom:false, grading:false }));
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = 'body > :not(#game):not(script):not(style) { visibility: hidden !important; }';
      document.head.append(style);
    });
  ` });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${web.port}/?renderer=${renderer}` });
  const deadline = Date.now() + 60000;
  while (!(await cdp.evalJs("Boolean(window.__gs && window.__BB_RENDER_INFO?.ready && document.body.classList.contains('ready'))"))) {
    assert.ok(Date.now() < deadline, 'Game did not initialize');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const frames = [];
  for (const [name, id, position, look, night, fogEvent = false] of cases) {
    const frame = await cdp.evalJs(`(async () => {
      const gs = window.__gs;
      window.__cam = ${JSON.stringify({p:position,l:look})};
      gs.setShowcase(false);
      gs.orbit = true;
      if (${name !== 'ha-long-recovered'}) gs.buildMap(window.__MAPS['${id}']);
      gs.setNight(${night});
      gs.setEvent('fog', ${fogEvent});
      gs.reviewClock = null;
      await gs.mapAssetsReady;
      await new Promise(resolve => setTimeout(resolve, 1450));
      gs.reviewClock = 10;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const { calls, drawCalls, triangles } = gs.renderer.info.render;
      return { backend: window.__BB_RENDER_INFO.backend, drawCalls: drawCalls ?? calls, triangles,
        density: gs.scene.fog.density, color: gs.scene.fog.color.getHexString(), assetsMissing: gs.missingAmbientAssets };
    })()`);
    assert.ok(frame.drawCalls > 0 && frame.triangles > 0, `${id} rendered no geometry`);
    frames.push({ name, ...frame });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(output, `${phase}-${renderer}-${name}.png`), Buffer.from(shot.data, 'base64'));
    console.log(name, frame);
  }
  const shaderProblem = /Invalid (?:CommandBuffer|BindGroup)|Shader Error|WGSL error|ValidationError/i;
  const gpuErrors = cdp.events.filter(({ method, params }) => method === 'Runtime.exceptionThrown' ||
    (method === 'Log.entryAdded' && shaderProblem.test(params.entry.text)) ||
    (method === 'Runtime.consoleAPICalled' && params.args.some(arg => shaderProblem.test(arg.value ?? arg.description ?? ''))));
  fs.writeFileSync(path.join(output, `${phase}-${renderer}.json`), JSON.stringify({ frames, gpuErrors }, null, 2) + '\n');
  assert.deepEqual(gpuErrors, []);
  if (phase === 'after') {
    const density = name => frames.find(frame => frame.name === name).density;
    assert.equal(density('landmark-indoor'), 0);
    assert.ok(density('ha-long-mist') < 0.006 && density('fansipan-snow') < 0.006);
    assert.ok(density('ha-long-event') > 0.04);
    assert.ok(Math.abs(density('ha-long-recovered') - density('ha-long-mist')) < 0.0005);
  }
} finally {
  cdp?.ws.close();
  chrome?.proc.kill('SIGKILL');
  chrome?.proc.stdout?.destroy();
  chrome?.proc.stderr?.destroy();
  web?.server.close();
  web?.server.closeAllConnections();
  await removeDirRobust(profile);
}
