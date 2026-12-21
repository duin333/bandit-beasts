import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from './render-map-thumbs.mjs';

const [dist = 'apps/web/dist', out = 'docs/reviews/bigupdate/shader-review', mapArg = 'cam_ranh_sub,fansipan_peak,hoi_an_lantern'] = process.argv.slice(2);
const maps = mapArg.split(',');
const presets = ['low', 'medium', 'high', 'ultra'];
const states = JSON.parse(fs.readFileSync('docs/reviews/bigupdate/wave1-expanded-states.json', 'utf8'));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-shaders-'));
const { server, port } = await startStaticServer(path.resolve(dist));
let browser, cdp;
const rows = [];
fs.mkdirSync(out, { recursive: true });

try {
  const local = process.env.BB_THUMB_LOCAL_SINGLE_PROCESS === '1';
  browser = await launchChrome(findChrome(), profile, { noSandbox: local, singleProcess: local, hardware: process.env.BB_THUMB_HARDWARE === '1' });
  cdp = await connectCdp(browser.debugPort);
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 768, height: 432, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/map-review.html' });
  await cdp.evalJs(`new Promise((resolve, reject) => {
    const start = performance.now();
    const poll = () => {
      if (window.__gs && window.__setReviewPreset) resolve(true);
      else if (performance.now() - start > 18000) reject(new Error('Review page failed to boot'));
      else setTimeout(poll, 100);
    };
    poll();
  })`);
  const device = await cdp.evalJs(`(() => {
    const gl = window.__gs.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION),
      gpuTimers: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
      halfFloatColor: !!gl.getExtension('EXT_color_buffer_float'),
    };
  })()`);
  console.log(device);

  for (const id of maps) {
    await cdp.evalJs(`(async () => {
      const name = ${JSON.stringify(id)};
      const map = window.__MAPS[name];
      const gs = window.__gs;
      window.__cam = name === 'fansipan_peak' ? { p:[8, 11, 36], l:[0, 4, -5] } :
        name === 'hoi_an_lantern' ? { p:[10, 16, 38], l:[0, 1, 1] } : { p:[13, 13, 37], l:[0, 0, -3] };
      gs.reviewClock = 9;
      gs.timer = null;
      gs.buildMap(map, name === 'hoi_an_lantern' ? 'heist_rush' : 'last_stand');
      gs.setNight(name === 'hoi_an_lantern');
      gs.setArenaStates(${JSON.stringify(states[id]?.active ?? [])});
      await window.__setReviewActors?.(map, 8);
      await new Promise(resolve => setTimeout(resolve, 450));
    })()`);
    for (const quality of presets) {
      const metric = await cdp.evalJs(`(async () => {
        const gs = window.__gs;
        const gl = gs.renderer.getContext();
        window.__setReviewPreset(${JSON.stringify(quality)});
        const collect = () => ({ sky: 0, opaque: 0, main: 0, bloom: 0, grade: 0, motion: 0, output: 0 });
        let passes = collect();
        const restores = [];
        const watch = (obj, name, slot) => {
          if (typeof obj?.[name] !== 'function') return;
          const fn = obj[name];
          obj[name] = function (...args) {
            const at = performance.now();
            try { return fn.apply(this, args); }
            finally { passes[slot] += performance.now() - at; }
          };
          restores.push(() => { obj[name] = fn; });
        };
        watch(gs.environment, 'draw', 'sky');
        watch(gs.waterH, 'capture', 'opaque');
        const composer = gs.post?.composer;
        if (gs.post?.active && composer) {
          composer.passes.forEach((pass, i) => watch(pass, 'render', ['main','bloom','motion','grade','output'][i]));
        } else {
          watch(gs, 'renderFrame', 'main');
        }
        const cpu = [], wall = [], gpu = [], queries = [], perPass = collect();
        const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const warm = performance.now();
        gs.render(1/60); gl.finish();
        const first = performance.now() - warm;
        for (let i=0; i<3; ++i) { gs.render(1/60); gl.finish(); }
        try {
          for (let i=0; i<12; ++i) {
            passes = collect();
            const q = ext ? gl.createQuery() : null;
            if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            const t0 = performance.now();
            gs.render(1/60);
            cpu.push(performance.now() - t0);
            if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); queries.push(q); }
            gl.finish();
            wall.push(performance.now() - t0);
            for (const k of Object.keys(passes)) perPass[k] += passes[k] / 12;
            await new Promise(resolve => requestAnimationFrame(resolve));
          }
          if (ext && !gl.getParameter(ext.GPU_DISJOINT_EXT)) for (const query of queries) {
            if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
          }
        } finally {
          for (const q of queries) gl.deleteQuery(q);
          restores.forEach(restore => restore());
        }
        const p = (xs, q) => xs.length ? +xs.sort((a,b) => a-b)[Math.ceil(q * xs.length)-1].toFixed(2) : null;
        const postBytes = gs.post?.active && composer ? [composer.renderTarget1, composer.renderTarget2].reduce((sum, rt) => sum + rt.width * rt.height * (rt.texture.type === 1016 ? 12 : 8), 0) : 0;
        return {
          firstMs: +first.toFixed(2), cpuP50: p(cpu,.5), cpuP95: p(cpu,.95), synchronizedP50: p(wall,.5), synchronizedP95: p(wall,.95),
          gpuP50: p(gpu,.5), gpuP95: p(gpu,.95), perPassCpuMs: perPass, draws: gs.renderer.info.render.calls,
          triangles: gs.renderer.info.render.triangles, textureCount: gs.renderer.info.memory.textures,
          estimatedTargetMiB: +((postBytes + (gs.environment?.bufferBytes ?? 0) + (gs.waterH?.bufferBytes ?? 0)) / 1048576).toFixed(2),
          actors: window.__reviewActorCount ?? 0,
        };
      })()`);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const bytes = Buffer.from(shot.data, 'base64');
      const file = id + '-' + quality + '.png';
      fs.writeFileSync(path.join(out, file), bytes);
      rows.push({ id, quality, ...metric, file, sha256: createHash('sha256').update(bytes).digest('hex') });
      console.log(id, quality, 'CPU p95', metric.cpuP95, 'sync p95', metric.synchronizedP95, 'draws', metric.draws);
    }
  }
  const faults = cdp.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
  fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify({ device, width: 768, height: 432, faults: faults.map(e => e.params.exceptionDetails?.exception?.description ?? e.params.args?.map(a => a.value ?? a.description).join(' ')), rows }, null, 2) + '\n');
  if (faults.length) throw new Error('Review contains browser runtime or shader errors');
} finally {
  cdp?.ws.close();
  browser?.proc.kill();
  browser?.proc.stdout?.destroy();
  browser?.proc.stderr?.destroy();
  server.close();
  server.closeAllConnections();
  await removeDirRobust(profile);
}
