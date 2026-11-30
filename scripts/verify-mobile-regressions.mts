// node scripts/verify-mobile-regressions.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { build } from "vite";
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from "./render-map-thumbs.mjs";

const fixture = "scripts/fixtures/mobile-regressions.html";
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-mobile-regressions-"));
const dist = path.join(temp, "dist");
let web: Awaited<ReturnType<typeof startStaticServer>> | undefined;
let browser: Awaited<ReturnType<typeof launchChrome>> | undefined;
let cdp: Awaited<ReturnType<typeof connectCdp>> | undefined;
const failures: unknown[] = [];

type TouchPoint = { id: number; x: number; y: number };
type InputReading = { mx: number; mz: number; punch: boolean; pp: boolean; grab: boolean; yaw: number; zoom: number };

try {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: "warn",
    build: { outDir: dist, emptyOutDir: false, minify: false, rollupOptions: { input: fixture } },
  });
  fs.copyFileSync(path.join(dist, fixture), path.join(dist, "index.html"));
  web = await startStaticServer(dist);
  browser = await launchChrome(findChrome(), path.join(temp, "profile"), { noSandbox: process.env.BB_CHROME_NO_SANDBOX === "1" });
  const page = cdp = await connectCdp(browser.debugPort);
  await page.send("Page.enable");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await page.send("Page.navigate", { url: `http://127.0.0.1:${web.port}/` });
  for (let i = 0; i < 200 && !await page.evalJs("Boolean(window.mobileRegression)"); i++) await delay(50);
  assert.ok(await page.evalJs("Boolean(window.mobileRegression)"), "fixture did not initialize");

  const point = (id: number, x: number, y: number): TouchPoint => ({ id, x, y });
  const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", ...touchPoints: TouchPoint[]) =>
    page.send("Input.dispatchTouchEvent", { type, touchPoints });
  const changeTouch = (type: "touchstart" | "touchmove" | "touchend" | "touchcancel", id: number, x?: number, y?: number) =>
    page.evalJs(`mobileRegression.changeTouch(${JSON.stringify(type)}, ${id}, ${x}, ${y})`);
  const read = (consume = false): Promise<InputReading> => page.evalJs(`(() => {
    const { input, scene } = mobileRegression;
    return { ...input.${consume ? "read()" : "peek()"}, zoom: scene.camZoom };
  })()`);
  const moving = (reading: InputReading) => Math.hypot(reading.mx, reading.mz) > 0.35;
  async function check(name: string, test: () => Promise<void>) {
    try {
      await test();
      console.log(`PASS ${name}`);
    } catch (error) {
      console.error(`FAIL ${name}: ${String(error)}`);
      failures.push(error);
    }
  }

  await check("joystick plus camera changes yaw without pinching", async () => {
    const stick = point(1, 70, 300);
    const camera = point(2, 660, 140);
    try {
      await touch("touchStart", stick);
      await touch("touchStart", stick, camera);
      const before = await read();
      assert.ok(moving(before), "joystick must be active before the camera gesture");
      await touch("touchMove", stick, point(2, 700, 140));
      await touch("touchMove", stick, point(2, 740, 145));
      const after = await read();
      assert.ok(moving(after), "camera drag must preserve movement");
      assert.ok(Math.abs(after.yaw - before.yaw) > 0.1, "two thumbs must move the player and turn the camera");
      assert.ok(Math.hypot(after.mx - before.mx, after.mz - before.mz) > 0.1, "movement direction must track the new yaw");
      assert.equal(after.zoom, before.zoom, "a thumb on the joystick is not a camera pinch");
    } finally {
      await touch("touchCancel");
    }
    assert.equal(moving(await read()), false, "touch cancellation must release the stick");
  });

  await check("punch and joystick remain independent, including a quick tap", async () => {
    await changeTouch("touchstart", 2, 780, 330);
    await changeTouch("touchstart", 1, 70, 300);
    const held = await read(true);
    assert.ok(moving(held) && held.punch && held.pp);
    await changeTouch("touchend", 2);
    const walking = await read();
    assert.ok(moving(walking), "releasing punch must leave joystick active");
    assert.equal(walking.punch, false);
    await changeTouch("touchstart", 2, 780, 330);
    await changeTouch("touchend", 2);
    const tapped = await read(true);
    assert.ok(moving(tapped), "tapping punch must leave joystick active");
    assert.equal(tapped.punch, false);
    assert.equal(tapped.pp, true, "short punch tap must survive until the next input read");
    assert.equal((await read(true)).pp, false, "punch latch is consumed once");
    await changeTouch("touchcancel", 1);
    assert.equal(moving(await read()), false);
  });

  await check("two camera touches still pinch and one can resume dragging", async () => {
    await changeTouch("touchstart", 1, 550, 160);
    await changeTouch("touchstart", 2, 660, 175);
    const before = await read();
    await changeTouch("touchmove", 2, 700, 175);
    await changeTouch("touchmove", 2, 745, 175);
    const pinched = await read();
    assert.ok(Math.abs(pinched.zoom - before.zoom) > 0.1, "two camera fingers must still zoom");
    await changeTouch("touchend", 2);
    await changeTouch("touchmove", 1, 610, 160);
    assert.ok(Math.abs((await read()).yaw - pinched.yaw) > 0.1, "remaining camera finger must resume dragging");
    await changeTouch("touchcancel", 1);
  });

  await check("a second joystick finger cannot release the active one", async () => {
    await changeTouch("touchstart", 1, 70, 300);
    await changeTouch("touchstart", 2, 75, 310);
    await changeTouch("touchend", 2);
    assert.ok(moving(await read()), "only the controlling joystick finger may release it");
    await changeTouch("touchend", 1);
    assert.equal(moving(await read()), false);
  });

  await check("movement, camera and attack work during the same input frame", async () => {
    const stick = point(1, 70, 300);
    const camera = point(2, 670, 140);
    const punch = point(3, 780, 330);
    try {
      await touch("touchStart", stick);
      await touch("touchStart", stick, camera);
      await touch("touchStart", stick, camera, punch);
      const before = await read();
      await touch("touchMove", stick, point(2, 730, 140), punch);
      const after = await read(true);
      assert.ok(moving(after) && after.punch && after.pp);
      assert.ok(Math.abs(after.yaw - before.yaw) > 0.1);
      assert.equal(after.zoom, before.zoom);
    } finally {
      await touch("touchCancel");
    }
    const canceled = await read();
    assert.equal(moving(canceled), false);
    assert.equal(canceled.punch, false);
  });

  await check("blur clears held touch state and grab lock", async () => {
    await page.evalJs("mobileRegression.settings.grabToggle = true");
    await changeTouch("touchstart", 1, 70, 300);
    await changeTouch("touchstart", 2, 710, 330);
    assert.ok((await read()).grab);
    await page.evalJs('window.dispatchEvent(new Event("blur"))');
    const after = await read();
    assert.equal(after.grab, false);
    assert.equal(moving(after), false);
    await changeTouch("touchcancel", 2);
    await changeTouch("touchcancel", 1);
  });

  await check("release outside, grab toggle and leaving gameplay clear touch state", async () => {
    const punch = point(2, 780, 330);
    await touch("touchStart", punch);
    assert.equal((await read(true)).punch, true);
    await touch("touchMove", point(2, 610, 170));
    await touch("touchEnd");
    assert.equal((await read()).punch, false);

    for (const grabbed of [true, false]) {
      await changeTouch("touchstart", 2, 710, 330);
      await changeTouch("touchend", 2);
      assert.equal((await read(true)).grab, grabbed);
    }
    await changeTouch("touchstart", 1, 70, 300);
    await changeTouch("touchstart", 2, 780, 330);
    await page.evalJs("mobileRegression.input.enabled = false");
    const stopped = await read();
    assert.equal(stopped.punch || stopped.pp || moving(stopped), false);
    await changeTouch("touchend", 1);
    await changeTouch("touchend", 2);
    await page.evalJs("mobileRegression.input.enabled = true");
  });

  await check("WebSocket connect coalesces startup, foreground and outstanding retry", async () => {
    const startup = await page.evalJs(`(() => {
      const { net, sockets } = mobileRegression;
      mobileRegression.connecting = [net.connect(), net.connect()];
      for (const attempt of mobileRegression.connecting) void attempt.catch(() => {});
      return sockets.length;
    })()`);
    assert.equal(startup, 1, "simultaneous connects must share one connecting socket");
    const foreground = await page.evalJs(`(async () => {
      const { net, sockets, connecting } = mobileRegression;
      sockets[0].finishOpen();
      await Promise.all(connecting);
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
      await net.connect();
      return { count: sockets.length, open: net.open };
    })()`);
    assert.deepEqual(foreground, { count: 1, open: true }, "foreground must keep a healthy socket");
    const replaced = await page.evalJs(`(async () => {
      const { net, sockets, messages } = mobileRegression;
      sockets[0].close();
      window.dispatchEvent(new Event("online"));
      const attempts = [net.connect(), net.connect()];
      const current = sockets.at(-1);
      current.finishOpen();
      await Promise.all(attempts);
      sockets[0].message({ t: "toast", msg: "stale" });
      sockets[0].close();
      current.message({ t: "toast", msg: "current" });
      net.send({ t: "getInv" });
      return { count: sockets.length, open: net.open, sent: current.sent, toast: messages.filter(m => m.t === "toast").map(m => m.msg) };
    })()`);
    assert.deepEqual(replaced, { count: 2, open: true, sent: [{ t: "getInv" }], toast: ["current"] });
    await delay(2300);
    assert.equal(await page.evalJs("mobileRegression.sockets.length"), 2, "an old retry must not replace the recovered connection");
  });

  await check("offline close waits for the online event before opening another socket", async () => {
    const offline = await page.evalJs(`(async () => {
      const { net, sockets } = mobileRegression;
      Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
      const count = sockets.length;
      sockets.at(-1).close();
      await net.connect();
      return { added: sockets.length - count, open: net.open };
    })()`);
    assert.deepEqual(offline, { added: 0, open: false });
    await delay(2300);
    const restored = await page.evalJs(`(() => {
      const { net, sockets } = mobileRegression;
      Reflect.deleteProperty(navigator, "onLine");
      window.dispatchEvent(new Event("online"));
      document.dispatchEvent(new Event("visibilitychange"));
      sockets.at(-1).finishOpen();
      return { sockets: sockets.length, open: net.open };
    })()`);
    assert.deepEqual(restored, { sockets: 3, open: true });
  });
} finally {
  cdp?.ws.close();
  browser?.proc.kill();
  if (web) await new Promise<void>(resolve => web.server.close(() => resolve()));
  await removeDirRobust(temp);
}

if (failures.length) throw new AggregateError(failures, "Mobile regression checks failed");
