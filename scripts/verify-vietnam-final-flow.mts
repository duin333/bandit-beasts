import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { GAME_MODES, MAP_IDS, MAPS, mapsForGameMode, matchTeamCapacities, VIETNAM_IDS, type GameModeId } from '@bb/shared';
import { spawnIsolatedServer, WsClient } from '../apps/server/test/e2e/harness';
import { findChrome, launchChrome, connectCdp, removeDirRobust, startStaticServer } from './render-map-thumbs.mjs';

const selected = process.argv.find(arg => arg.startsWith('--maps='))?.slice(7).split(',');
const selectedModes = process.argv.find(arg => arg.startsWith('--modes='))?.slice(8).split(',');
const renderer = process.argv.find(arg => arg.startsWith('--renderer='))?.slice(11);
const captureScreenshots = !process.argv.includes('--no-screenshots');
const maps = [...VIETNAM_IDS, ...MAP_IDS].filter(id => !selected || selected.includes(id));
const pairs = maps.flatMap(map => (MAPS[map].modes ?? ['classic'] as const).filter(mode => !selectedModes || selectedModes.includes(mode)).map(mode => ({ map, mode })));
assert.ok(pairs.length, 'At least one known map is required');
const output = process.argv.find(arg => arg.startsWith('--out-dir='))?.slice(10) ?? 'docs/review/G01-gameplay-classic';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-gameplay-flow-'));
const results: Record<string, unknown>[] = [];
let chrome: any, cdp: any, web: any, server: Awaited<ReturnType<typeof spawnIsolatedServer>> | undefined, peer: WsClient | undefined;

async function wait(expression: string, label: string, timeout = 25000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await cdp.evalJs(expression).catch(() => false)) return;
    await delay(100);
  }
  throw new Error('Timed out: ' + label);
}

const click = (selector: string) => cdp.evalJs(`document.querySelector(${JSON.stringify(selector)}).click()`);
const visible = (id: string) => `!document.getElementById('${id}').classList.contains('hidden')`;

async function capture(name: string) {
  if (!captureScreenshots) return;
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(shot.data, 'base64'));
}

async function selectMode(mode: GameModeId) {
  await click('[data-quick]');
  await click(`[data-game-mode="${mode}"]`);
  await click('#stepNext');
}

async function enterVote(withPeer: boolean) {
  if (withPeer) {
    peer!.sendRaw({ t: 'ready', on: true });
    await wait("!document.getElementById('btnStart').disabled", 'peer ready');
  }
  await click('#btnStart');
  await wait('Boolean(__flowLobby.room.lineupEndsAt && document.querySelector("[data-lineup-pick]"))', 'lineup');
  if (withPeer) peer!.sendRaw({ t: 'ready', on: true });
  await click('[data-lineup-pick]');
  await wait(visible('mapVoteScr'), 'map vote after lineup');
}

async function voteAndPlay(map: string, mode: GameModeId, playerCount: number) {
  const options = await cdp.evalJs("[...document.querySelectorAll('.mv-card')].map(button => button.dataset.mv)");
  assert.deepEqual(options, mapsForGameMode(mode));
  peer!.sendRaw({ t: 'voteMap', map });
  await click(`.mv-card[data-mv="${map}"]`);
  await wait(`Boolean(${visible('hud')} && __gs.latest?.players.length === ${playerCount} && __gs.mapDef.id === ${JSON.stringify(map)})`, 'live gameplay');
  await cdp.evalJs('__gs.mapAssetsReady.then(() => true)');
  await wait(`__BB_RENDER_INFO.backend === 'legacy' || window.__BB_TSL_STATE__?.mapId === ${JSON.stringify(map)}`, 'renderer switched to voted map');
  assert.equal(await cdp.evalJs('__gs.showSellVaults'), mode === 'classic');
  assert.equal(await cdp.evalJs('__gs.latest.modeState?.mode ?? null'), mode === 'classic' ? null : mode);
  if (mode === 'heist_rush' || mode === 'team_score') {
    const kind = mode === 'heist_rush' ? 'escape_gate' : 'score_ball';
    assert.equal(await cdp.evalJs(`__gs.latest.mechanics.some(state => state.kind === '${kind}')`), true);
  }
}

async function reloadMatch(map: string, playerCount: number) {
  const beforeReload = await cdp.evalJs('performance.timeOrigin');
  await cdp.send('Page.reload', { ignoreCache: true });
  await wait(`Boolean(performance.timeOrigin !== ${beforeReload} && window.__flowResumed &&
    __gs.latest?.players.length === ${playerCount} && __gs.mapDef.id === '${map}')`, 'reload and resume', 45000);
  if (renderer) assert.equal(await cdp.evalJs("new URLSearchParams(location.search).get('renderer')"), renderer);
}

fs.mkdirSync(output, { recursive: true });
try {
  server = await spawnIsolatedServer({ NO_START_AUG: '1', REPLAY_OFF: '1' }, new URL('../apps/server/test/e2e/b5-controlled-server.ts', import.meta.url));
  web = await startStaticServer(path.resolve('apps/web/dist'));
  const singleProcess = process.argv.includes('--single-process');
  chrome = await launchChrome(findChrome(), profile, { hardware: process.argv.includes('--hardware'), singleProcess, noSandbox: singleProcess });
  cdp = await connectCdp(chrome.debugPort);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  if (singleProcess) await cdp.send('Network.setBypassServiceWorker', { bypass: true });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    localStorage.setItem('bb.name', 'Flow browser');
    localStorage.setItem('bb.lang', 'vi');
    localStorage.setItem('bb.settings', JSON.stringify({ quality:'low', dynamicRes:false, bloom:false, grading:false }));
    window.__flowRematches = 0;
    window.__flowTransitions = [];
    const trace = (event) => {
      const events = JSON.parse(sessionStorage.getItem('bb.flowAudit') || '[]');
      events.push(event);
      sessionStorage.setItem('bb.flowAudit', JSON.stringify(events.slice(-40)));
    };
    addEventListener('pagehide', () => trace({ type: 'pagehide', gameplay: !document.getElementById('hud')?.classList.contains('hidden') }));
    window.WebSocket = class extends WebSocket {
      send(data) {
        if (typeof data === 'string') {
          const { t } = JSON.parse(data);
          if (t === 'resume' || t === 'leaveRoom') trace({ type: t, direction: 'sent' });
        }
        return super.send(data);
      }
      constructor(...args) {
        super(...args);
        this.addEventListener('message', event => {
          if (typeof event.data !== 'string') return;
          const m = JSON.parse(event.data);
          if (['resumeToken','welcome','resumed','start','end','left'].includes(m.t)) trace({ type: m.t, direction: 'received' });
          if (['welcome','resumed','start','end','error','left','nextMatch'].includes(m.t)) {
            window.__flowTransitions.push({ type: m.t, code: m.code, map: m.mapId, mode: m.gameMode });
          }
          if (m.t === 'lobby') window.__flowLobby = m;
          if (m.t === 'end') window.__flowEnd = m;
          if (m.t === 'nextMatch') window.__flowRematches++;
          if (m.t === 'resumed') window.__flowResumed = m;
        });
      }
    };
  ` });
  const url = new URL(`http://127.0.0.1:${web.port}/`);
  url.searchParams.set('server', server.wsUrl);
  if (renderer) url.searchParams.set('renderer', renderer);
  await cdp.send('Page.navigate', { url: url.href });
  await wait("Boolean(window.__gs && window.__BB_RENDER_INFO?.ready && document.body.classList.contains('ready'))", 'application ready', 90000);

  await click('#title [data-go=guide], #bookBtn');
  await wait(`${visible('guide')} && ['1vs3', 'Fansipan', '3,5 giây'].every(text => document.getElementById('guideBody').textContent.includes(text))`, 'updated in-game guide');
  await capture('guide-last-stand');
  await click('#guide .guide-nav button[data-i="1"]');
  await wait("Math.abs(document.getElementById('g-modes').getBoundingClientRect().top - document.getElementById('guideBody').getBoundingClientRect().top) < 25", 'game modes chapter');
  assert.deepEqual(await cdp.evalJs("[...document.querySelectorAll('#g-modes h3')].map(title => title.textContent)"),
    ['Cổ điển', 'Last Stand', 'Team Score', 'Heist Rush', 'Chaos Lab']);
  await capture('guide-mode-details');
  await cdp.evalJs("document.querySelectorAll('#g-modes h3')[2].scrollIntoView({ block: 'start', behavior: 'instant' })");
  await capture('guide-mode-objectives');
  await click('#guide [data-back]');
  assert.ok(await cdp.evalJs("fetch('/huong-dan.html').then(response => response.text()).then(text => ['1vs3', '3,5 giây', 'Golden Score', 'Heist Rush', 'Chaos Lab'].every(term => text.includes(term)))"));

  await click('[data-quick]');
  assert.equal(await cdp.evalJs("document.querySelectorAll('[data-game-mode]').length"), 5);
  await click('[data-game-mode="classic"]');
  await wait("[...document.querySelectorAll('.bb-mode-card img')].every(img => img.complete && img.naturalWidth > 0)", 'mode thumbnails');
  assert.ok(await cdp.evalJs(`(() => {
    const body = document.getElementById('stepBody').getBoundingClientRect();
    return [...document.querySelectorAll('.bb-mode-card')].every(card => card.getBoundingClientRect().right <= body.right + 1);
  })()`), 'mode cards fit the picker');
  await capture('mode-picker-desktop');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await delay(300);
  await capture('mode-picker-mobile');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await click('#stepNext');
  await click('[data-find]');
  await wait("window.__flowLobby?.room.gameMode === 'classic'", 'Classic Find Room');
  assert.deepEqual(await cdp.evalJs('__flowLobby.room.mapPool'), MAP_IDS);
  await wait('Boolean(__flowLobby.room.lineupEndsAt && document.querySelector("[data-lineup-pick]"))', 'quick auto-start enters lineup');
  await click('[data-lineup-pick]');
  await wait(visible('mapVoteScr'), 'quick map vote');
  await click('.mv-card[data-mv="harbor_sunset"]');
  await wait(`Boolean(${visible('hud')} && __gs.latest?.players.length === 8 && __gs.gameMode === 'classic' && __gs.mapDef.id === 'harbor_sunset')`, 'quick Classic gameplay');
  await cdp.evalJs('__gs.mapAssetsReady.then(() => true)');
  await capture('harbor_sunset-classic-quick');
  await click('#hudSet');
  await click('#msetLeave');
  await wait(visible('title'), 'leave quick match');

  await click('[data-practice]');
  await wait(`Boolean(${visible('hud')} && __gs.latest?.players.length === 8 && __gs.gameMode === 'classic')`, 'practice with Classic rules');
  await click('#hudSet');
  await click('#msetLeave');
  await wait(visible('title'), 'leave practice');

  for (const { map, mode } of pairs) {
    const format = mode === 'last_stand' && map === 'cam_ranh_sub' ? '1x4'
      : mode === 'team_score' && process.argv.includes('--three-per-team') ? '3x2' : GAME_MODES[mode].defaultFormat;
    const capacities = matchTeamCapacities(format);
    const playerCount = capacities?.reduce((sum, n) => sum + n, 0) ?? 8;
    const result: Record<string, unknown> = { map, mode, format, status: 'running' };
    results.push(result);
    await cdp.evalJs('window.__flowLobby = window.__flowEnd = null');
    await selectMode(mode);
    await click(`[data-format="${format}"]`);
    if (format === '1x4') {
      assert.equal(await cdp.evalJs("document.querySelector('[data-format=\"1x4\"]').textContent.trim()"), '1vs3');
      await capture('last-stand-1vs3-picker');
    }
    if (!await cdp.evalJs("document.querySelector('[data-opt=bots]').checked")) await click('[data-opt=bots]');
    assert.equal(await cdp.evalJs("Boolean(document.querySelector('[data-stepper=wizDur]'))"), mode === 'classic');
    await click('#stepNext');
    await wait('Boolean(window.__flowLobby)', 'create room');
    const lobby = await cdp.evalJs('__flowLobby');
    assert.equal(lobby.room.gameMode, mode);
    assert.equal(lobby.room.teamFormat, format);
    assert.deepEqual(lobby.room.mapPool, mapsForGameMode(mode));

    if (mode === 'classic') await enterVote(false);
    peer = await WsClient.connect(server.wsUrl);
    await peer.waitForMsg('welcome');
    peer.sendRaw({ t: 'join', code: lobby.code, name: 'Flow peer', animal: 'cat', gameMode: mode, teamFormat: format, mapPool: mapsForGameMode(mode) });
    await peer.waitForMsg('lobby');
    await wait('__flowLobby.players.length === 2', 'peer join');
    if (mode === 'classic') {
      await peer.waitForMsg('mapVote');
      assert.ok(await cdp.evalJs(visible('mapVoteScr')), 'host stays in map vote when a peer joins');
      if (map === 'pirate_isle') {
        await wait("[...document.querySelectorAll('.mv-card img')].every(img => img.complete && img.naturalWidth > 0)", 'all Classic map thumbnails');
        assert.ok(await cdp.evalJs("document.getElementById('mvStatus').textContent.startsWith('Chọn bản đồ bạn muốn chơi')"));
        await capture('classic-map-vote');
      }
    } else await enterVote(true);
    await voteAndPlay(map, mode, playerCount);
    if (capacities) await wait(`__gs.latest?.modeState?.scores.length === ${capacities.length}`, 'scoreboard has the expected teams');
    await delay(250);
    const metrics = await cdp.evalJs(`(() => {
      const frame = __gs.renderer.info.render;
      return { drawCalls: frame.drawCalls ?? frame.calls, triangles: frame.triangles,
        backend: __BB_RENDER_INFO.backend, stats: __gs.stats() };
    })()`);
    assert.ok(metrics.drawCalls > 0 && metrics.triangles > 0, 'renderer drew the match');
    result.renderer = metrics;
    await capture(`${map}-${mode}-play`);

    if (map === 'cam_ranh_sub' && mode === 'last_stand') {
      await wait("__gs.latest?.mechanics.some(s => s.kind === 'survival' && s.hazard === 'water' && s.height > -2.2)", 'Cam Ranh continuous rise');
      await capture('cam-ranh-tide-active');
    }
    if (map === 'fansipan_peak' && mode === 'last_stand') {
      await wait("__gs.latest?.mechanics.some(s => s.kind === 'survival' && s.hazard === 'snow' && s.radius < 27)", 'Fansipan storm');
      await capture('fansipan-storm');
      await server.control({ op: 'ring-out', code: lobby.code });
      const follow = '__gs.latest?.players.find(player => player.id === __gs.eliminationFollowId)';
      const local = '__gs.latest?.players.find(player => player.id === __gs.myId)';
      await wait(`${local}?.dead && ${follow}?.team === ${local}?.team`, 'camera follows a teammate');
      await capture('fansipan-elimination-teammate');
      await server.control({ op: 'ring-out', code: lobby.code, team: true });
      await wait(`${local}?.dead && ${follow} && ${follow}.team !== ${local}.team`, 'camera falls back to an opponent');
      await capture('fansipan-elimination-opponent');
    }

    if (mode !== 'classic') {
      await reloadMatch(map, playerCount);
      result.resume = true;
    }
    const host = (await server.control({ op: 'inspect', code: lobby.code })).host;
    await server.control({ op: 'finish', code: lobby.code });
    await wait('Boolean(window.__flowEnd)', 'authoritative result packet');
    await wait(`${visible('end')} && document.getElementById('endBanks').children.length`, 'result screen');
    const end = await cdp.evalJs('({ winner: __flowEnd.winner, scores: __flowEnd.banks, seed: document.getElementById("endSeed").textContent })');
    assert.equal(end.scores.length, capacities?.length ?? (format === 'duo' ? 4 : 2));
    assert.ok(end.seed.length > 0);
    result.result = end;
    if (mode === 'classic') await capture(`${map}-classic-result`);
    await wait(`window.__flowRematches > 0 && ${visible('lobby')} && __flowLobby?.players.length === 2`, 'automatic rematch');
    const next = await cdp.evalJs('__flowLobby');
    assert.equal(next.code, lobby.code);
    assert.equal(next.host, host);
    assert.equal(next.room.gameMode, mode);
    assert.equal(next.room.teamFormat, format);
    assert.deepEqual(next.room.mapPool, mapsForGameMode(mode));

    if (next.host === lobby.host && await cdp.evalJs(visible('btnStart'))) {
      await enterVote(true);
    } else {
      // The peer becomes host on browser disconnect. It stays host after the browser resumes.
      await click('#btnReady');
      await wait("__flowLobby.players.some(player => player.name === 'Flow browser' && player.ready)", 'rematch peer ready acknowledged');
      peer.sendRaw({ t: 'startMapVote' });
      await wait('Boolean(__flowLobby.room.lineupEndsAt)', 'rematch lineup');
      peer.sendRaw({ t: 'ready', on: true });
      await click('[data-lineup-pick]');
      await wait(visible('mapVoteScr'), 'rematch vote');
    }
    await voteAndPlay(map, mode, playerCount);
    if (mode === 'classic') {
      await reloadMatch(map, playerCount);
      result.resume = true;
    }
    await click('#hudSet');
    await click('#msetLeave');
    await wait(visible('title'), 'leave the rematch');
    await peer.close();
    peer = undefined;
    result.status = 'passed';
    console.log('PASS', map, mode, format);
  }
  const errors = cdp.events.filter((event: any) => event.method === 'Runtime.exceptionThrown' ||
    (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error') ||
    (event.method === 'Log.entryAdded' && event.params.entry.level === 'error' && event.params.entry.source !== 'network'));
  const networkErrors = cdp.events.filter((event: any) => event.method === 'Log.entryAdded' &&
    event.params.entry.level === 'error' && event.params.entry.source === 'network').map((event: any) => event.params.entry);
  const warnings = [...new Set(cdp.events.flatMap((event: any) => {
    if (event.method === 'Log.entryAdded' && event.params.entry.level === 'warning') return [event.params.entry.text];
    if (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'warning') {
      return [event.params.args.map((arg: any) => arg.value ?? arg.description).join(' ')];
    }
    return [];
  }))];
  fs.writeFileSync(path.join(output, 'browser.json'), JSON.stringify({
    entryChecks: { classicQuickMatch: 'passed', practice: 'passed', desktopAndMobileModePicker: 'passed' },
    results, errors, networkErrors, warnings,
  }, null, 2) + '\n');
  assert.deepEqual(errors, [], 'Browser console or shader errors');
  assert.deepEqual(warnings.filter(message => /Index range|Invalid (?:CommandBuffer|BindGroup)|Shader Error/i.test(message)), [], 'GPU validation errors');
} catch (error) {
  fs.writeFileSync(path.join(output, 'browser-failure.json'), JSON.stringify({
    error: String(error), results,
    screen: await cdp?.evalJs('document.body.innerText.slice(-1400)').catch(() => null),
    transitions: await cdp?.evalJs('window.__flowTransitions').catch(() => null),
    reloadTrace: await cdp?.evalJs('JSON.parse(sessionStorage.getItem("bb.flowAudit") || "[]")').catch(() => null),
    console: cdp?.events.filter((event: any) => event.method === 'Runtime.exceptionThrown' ||
      event.method === 'Runtime.consoleAPICalled' || event.method === 'Log.entryAdded')
      .filter((event: any, i: number, events: any[]) => event.method === 'Runtime.exceptionThrown' ||
        i === events.findIndex(other => other.method === event.method &&
          (other.params.entry?.text ?? other.params.args?.[0]?.value) === (event.params.entry?.text ?? event.params.args?.[0]?.value))).slice(0, 45),
    server: server?.stderr().slice(-2000),
  }, null, 2) + '\n');
  throw error;
} finally {
  cdp?.ws.close();
  chrome?.proc.kill();
  await peer?.close();
  await server?.close();
  if (web) await new Promise<void>(resolve => web.server.close(() => resolve()));
  await removeDirRobust(profile);
}
