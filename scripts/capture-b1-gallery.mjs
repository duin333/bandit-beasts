import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStaticServer, findChrome, launchChrome, connectCdp, removeDirRobust } from './render-map-thumbs.mjs';

const output = path.resolve('docs/reviews/b1/browser');
fs.copyFileSync(path.join(output, 'sockets.html'), path.join(output, 'index.html'));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-socket-gallery-'));
const web = await startStaticServer(output);
let proc, cdp;
try {
  const chrome = await launchChrome(findChrome(), profile); proc = chrome.proc;
  cdp = await connectCdp(chrome.debugPort); await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 3400, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${web.port}/` });
  const deadline = Date.now() + 15000;
  while (!await cdp.evalJs('document.images.length===40&&[...document.images].every(i=>i.complete&&i.naturalWidth>0)')) {
    if (Date.now() > deadline) throw new Error('Socket review gallery did not finish loading all 40 photos');
    await new Promise(r => setTimeout(r, 50));
  }
  const screenshot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(output, 'socket-contact-sheet.png'), Buffer.from(screenshot.data, 'base64'));
  console.log('Captured 40-photo B1 socket review gallery');
} finally {
  cdp?.ws.close(); proc?.kill(); await new Promise(r => web.server.close(r)); await removeDirRobust(profile);
}
