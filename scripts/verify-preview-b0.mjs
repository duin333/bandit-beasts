import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { findChrome, launchChrome, connectCdp, removeDirRobust, startStaticServer } from './render-map-thumbs.mjs';

// Start Vite, then: node scripts/verify-preview-b0.mjs [URL] [output-directory]
const built = process.argv[2] === '--built';
const web = built ? await startStaticServer(path.resolve('apps/web/dist')) : null;
const url = built ? `http://127.0.0.1:${web.port}/preview.html` : process.argv[2] ?? 'http://127.0.0.1:5187/preview.html';
const output = path.resolve(process.argv[3] ?? 'docs/reviews/bigupdate/b0');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-b0-'));
assert.ok(profile.startsWith(path.join(os.tmpdir(), 'bb-b0-')));
fs.mkdirSync(output, { recursive: true });
let chrome, cdp;
const report = { date: new Date().toISOString(), url, node: process.version, platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, viewports: [] };
try {
  chrome = await launchChrome(findChrome(), profile, { hardware: true });
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable');
  for (const viewport of [{ width: 1280, height: 720 }, { width: 844, height: 390 }]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url });
    let ready = false;
    for (let i = 0; i < 300; i++) {
      ready = await cdp.evalJs('Boolean(window.__b0?.ready)').catch(() => false);
      const error = await cdp.evalJs('document.querySelector("#error")?.textContent').catch(() => '');
      if (error) throw new Error(`Preview initialization: ${error}`);
      if (ready) break; await delay(100);
    }
    assert.ok(ready, `Preview not ready: ${JSON.stringify(cdp.events.slice(-12))}`);
    const captures = [];
    const screenshot = async name => {
      const result = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const bytes = Buffer.from(result.data, 'base64');
      assert.ok(bytes.length > 5000); assert.equal(bytes.readUInt32BE(0), 0x89504e47);
      fs.writeFileSync(path.join(output, name + '.png'), bytes); captures.push(name + '.png');
    };
    const fixtures = await cdp.evalJs('__b0.fixtures');
    for (let i = 0; i < fixtures.length; i++) {
      await cdp.evalJs(`__b0.selectFixture(${i})`);
      assert.equal(await cdp.evalJs('document.documentElement.scrollWidth > innerWidth'), false);
      assert.equal(await cdp.evalJs('document.documentElement.scrollHeight > innerHeight'), false);
      await screenshot(`${viewport.width}-${fixtures[i].replaceAll('/', '-')}`);
    }
    const measurements = [];
    for (const shells of [0, 3, 5]) {
      await cdp.evalJs(`__b0.setShells(${shells})`); await delay(500);
      const before = await cdp.evalJs('__b0.stats()');
      assert.deepEqual(before.errors, []); assert.ok(before.calls > 0); assert.equal(before.skeletonsShared, true);
      await screenshot(`${viewport.width}-fur-${shells}-close`);
      await delay(300);
      const after = await cdp.evalJs('__b0.stats()');
      assert.ok(after.animationTime > before.animationTime, 'Animation must advance');
      await screenshot(`${viewport.width}-fur-${shells}-motion`);
      const resolutionSweep = [];
      for (const scale of [1, 0.5]) {
        await cdp.evalJs(`__b0.setScale(${scale})`); await delay(300);
        const samples = [];
        for (let i = 0; i < 12; i++) samples.push(await cdp.evalJs('__b0.gpuSample()'));
        resolutionSweep.push({ scale, stats: await cdp.evalJs('__b0.stats()'), gpuMs: samples });
      }
      await cdp.evalJs('__b0.setScale(1)');
      measurements.push({ shells, before, after, resolutionSweep });
    }
    const lifecycle = [];
    for (let i = 0; i < 20; i++) {
      await cdp.evalJs('__b0.closeBeast(); __b0.openBeast()'); await delay(30);
      lifecycle.push(await cdp.evalJs('__b0.stats()'));
    }
    const warm = lifecycle[2], end = lifecycle.at(-1);
    for (const field of ['textures', 'geometries', 'programs']) assert.equal(end[field], warm[field], `Resource drift: ${field}`);
    assert.deepEqual(end.errors, []);
    const runtimeErrors = cdp.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
    assert.deepEqual(runtimeErrors, [], JSON.stringify(runtimeErrors));
    report.viewports.push({ ...viewport, captures, measurements, lifecycle });
    console.log(`${viewport.width}x${viewport.height}: ${fixtures.length} fixtures, fur 0/3/5, 20 lifecycle cycles OK`);
    await cdp.evalJs('__b0.dispose()');
    assert.equal(await cdp.evalJs('document.querySelectorAll("canvas").length'), 0);
  }
  report.status = 'passed';
} catch (error) {
  report.status = 'failed'; report.error = String(error); throw error;
} finally {
  fs.writeFileSync(path.join(output, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  cdp?.ws.close(); chrome?.proc.kill(); await delay(500); await removeDirRobust(profile);
  web?.server.close(); web?.server.closeAllConnections();
}
