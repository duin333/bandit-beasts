import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import bs58 from "bs58";
import nacl from "tweetnacl";
import WebSocket, { type RawData } from "ws";

// ============================================================================
// Repo Path Constants
// ============================================================================

export const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
export const SERVER_DIR = join(REPO_ROOT, "apps", "server");
export const WEB_DIR = join(REPO_ROOT, "apps", "web");
export const SHARED_DIR = join(REPO_ROOT, "packages", "shared");

// ============================================================================
// Test Case Registry & Structured Report
// ============================================================================

export type E2ETier = 1 | 2 | 3 | 4;

export interface E2ECaseResult {
  id: string;
  tier: E2ETier;
  featureIds: number[];
  title: string;
  status: "pass" | "fail";
  durationMs: number;
  error?: string;
}

interface RegisteredCase {
  id: string;
  tier: E2ETier;
  featureIds: number[];
  title: string;
  fn: () => Promise<void> | void;
}

const registeredCases: RegisteredCase[] = [];
const registeredIds = new Set<string>();

export function e2eCase(
  opts: { id: string; tier: E2ETier; featureIds: number[]; title: string },
  fn: () => Promise<void> | void,
): void {
  assert.ok(opts.id && opts.id.trim().length > 0, "e2eCase requires non-empty id");
  assert.ok(!registeredIds.has(opts.id), `Duplicate E2E case id: ${opts.id}`);
  assert.ok([1, 2, 3, 4].includes(opts.tier), `Invalid E2E tier: ${opts.tier}`);
  assert.ok(Array.isArray(opts.featureIds), "e2eCase requires featureIds array");
  registeredIds.add(opts.id);
  registeredCases.push({
    id: opts.id,
    tier: opts.tier,
    featureIds: [...opts.featureIds],
    title: opts.title,
    fn,
  });
}

function parseTierEnv(raw: string | undefined): E2ETier | null {
  if (!raw || raw === "all") return null;
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3 || n === 4) return n;
  throw new Error(`Invalid E2E_TIER value: ${raw}`);
}

function parseFeatureEnv(raw: string | undefined): number | null {
  if (!raw || raw === "all") return null;
  const m = String(raw).trim().match(/^(?:F)?0*(\d+)$/i);
  if (!m) throw new Error(`Invalid E2E_FEATURE value: ${raw}`);
  return Number(m[1]);
}

export async function runRegisteredCases(suiteName: string): Promise<void> {
  const tierFilter = parseTierEnv(process.env.E2E_TIER);
  const featureFilter = parseFeatureEnv(process.env.E2E_FEATURE);

  const selected = registeredCases.filter((c) => {
    if (tierFilter !== null && c.tier !== tierFilter) return false;
    if (featureFilter !== null && !c.featureIds.includes(featureFilter)) return false;
    return true;
  });

  const results: E2ECaseResult[] = [];
  let failed = 0;

  for (const c of selected) {
    const t0 = Date.now();
    try {
      await c.fn();
      const durationMs = Date.now() - t0;
      results.push({
        id: c.id,
        tier: c.tier,
        featureIds: c.featureIds,
        title: c.title,
        status: "pass",
        durationMs,
      });
      console.log(`[PASS] ${c.id} (${durationMs}ms) — ${c.title}`);
    } catch (err) {
      failed++;
      const durationMs = Date.now() - t0;
      const errMsg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
      const detail = err instanceof Error && err.stack ? err.stack : errMsg;
      results.push({
        id: c.id,
        tier: c.tier,
        featureIds: c.featureIds,
        title: c.title,
        status: "fail",
        durationMs,
        error: errMsg,
      });
      console.error(`[FAIL] ${c.id} (${durationMs}ms) — ${c.title}\n${detail}`);
    }
  }

  const reportFile = process.env.E2E_REPORT_FILE;
  if (reportFile) {
    mkdirSync(dirname(reportFile), { recursive: true });
    writeFileSync(reportFile, JSON.stringify({ suiteName, results }, null, 2), "utf8");
  }

  const passed = results.length - failed;
  console.log(`\nSuite "${suiteName}": ${passed}/${results.length} passed, ${failed} failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

// ============================================================================
// Process & SQLite Isolation
// ============================================================================

async function reserveEphemeralPort(): Promise<number> {
  return await new Promise<number>((resolvePort, rejectPort) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", rejectPort);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => rejectPort(new Error("Failed to resolve ephemeral port")));
        return;
      }
      const { port } = addr;
      srv.close((err) => {
        if (err) rejectPort(err);
        else resolvePort(port);
      });
    });
  });
}

async function removeDirWithRetry(dir: string): Promise<void> {
  if (!existsSync(dir)) return;
  const maxAttempts = 12;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      rmSync(dir, { recursive: true, force: true });
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (i === maxAttempts - 1 || (code !== "EBUSY" && code !== "EPERM" && code !== "ENOTEMPTY")) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 80));
    }
  }
}

export interface IsolatedEnv {
  dir: string;
  dbPath: string;
  env: Record<string, string>;
  port: number;
  cleanup: () => Promise<void>;
}

export async function createIsolatedEnv(): Promise<IsolatedEnv> {
  const dir = mkdtempSync(join(os.tmpdir(), "bb-e2e-"));
  const port = await reserveEphemeralPort();
  const dbPath = join(dir, "bb.sqlite");
  const env: Record<string, string> = {
    BB_DB: dbPath,
    DATA_DIR: dir,
    CUSTOMMAP_FILE: join(dir, "custommaps.json"),
    TELEMETRY_FILE: join(dir, "telemetry.ndjson"),
    REPLAY_DIR: join(dir, "replays"),
    REPLAY_OFF: "1",
    MAX_CONN_PER_IP: "200",
    AUTH_SECRET: `e2e-auth-${randomBytes(16).toString("hex")}`,
    SERVER_KEYPAIR: "",
    PORT: String(port),
  };
  return {
    dir,
    dbPath,
    env,
    port,
    cleanup: () => removeDirWithRetry(dir),
  };
}

export interface IsolatedServer {
  baseUrl: string;
  wsUrl: string;
  port: number;
  dbPath: string;
  dir: string;
  stdout: () => string;
  stderr: () => string;
  close: () => Promise<void>;
  control: (command: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

async function killProcessTree(pid: number | undefined): Promise<void> {
  if (!pid) return;
  if (process.platform === "win32") {
    await new Promise<void>((res) => {
      const killer = spawn("taskkill", ["/pid", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
      killer.on("exit", () => res());
      killer.on("error", () => res());
    });
  } else {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      /* ignore already-exited */
    }
  }
}

async function attemptSpawnServer(extraEnv?: Record<string, string>, bootstrap?: URL): Promise<IsolatedServer> {
  const iso = await createIsolatedEnv();
  const onWindows = process.platform === "win32";
  const entry = onWindows || bootstrap
    ? [
        "--input-type=module",
        "-e",
        `process.on("message", message => { if (message === "shutdown") process.emit("SIGTERM"); }); await import(${JSON.stringify(bootstrap?.href ?? './src/index.ts')})`,
      ]
    : ["src/index.ts"];

  const child = spawn(process.execPath, ["--import", "tsx", ...entry], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      NODE_NO_WARNINGS: process.env.NODE_NO_WARNINGS ?? "1",
      PROFILE: "hackathon_full",
      ...iso.env,
      ...(extraEnv ?? {}),
    },
    stdio: ["ignore", "pipe", "pipe", "ipc"],
    windowsHide: true,
  });

  let stdoutBuf = "";
  let stderrBuf = "";
  child.stdout?.on("data", (d: Buffer) => {
    stdoutBuf += d.toString("utf8");
  });
  child.stderr?.on("data", (d: Buffer) => {
    stderrBuf += d.toString("utf8");
  });

  let exited = false;
  let exitCode: number | null = null;
  let exitSignal: NodeJS.Signals | null = null;
  const exitPromise = new Promise<void>((res) => {
    child.on("exit", (code, sig) => {
      exited = true;
      exitCode = code;
      exitSignal = sig;
      res();
    });
  });

  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    try {
      if (!exited) {
        if (onWindows) {
          try {
            if (child.connected) child.send("shutdown");
          } catch {
            /* ignore closed IPC */
          }
        } else {
          try {
            child.kill("SIGTERM");
          } catch {
            /* ignore */
          }
        }
        await Promise.race([exitPromise, new Promise<void>((r) => setTimeout(r, 5000))]);
        if (!exited) {
          await killProcessTree(child.pid);
          await Promise.race([exitPromise, new Promise<void>((r) => setTimeout(r, 3000))]);
        }
      }
    } finally {
      await iso.cleanup();
    }
  };

  try {
    const startDeadline = Date.now() + 15_000;
    while (!stdoutBuf.includes("Bandit Beasts server:")) {
      if (exited) {
        const combined = `${stdoutBuf}\n${stderrBuf}`;
        const err = new Error(
          `Isolated server exited early (code=${exitCode}, signal=${exitSignal}) before readiness banner.\n--- stdout ---\n${stdoutBuf}\n--- stderr ---\n${stderrBuf}`,
        );
        if (combined.includes("EADDRINUSE")) {
          (err as Error & { isAddrInUse?: boolean }).isAddrInUse = true;
        }
        throw err;
      }
      if (Date.now() >= startDeadline) {
        throw new Error(
          `Timed out waiting 15000ms for "Bandit Beasts server:" banner.\n--- stdout ---\n${stdoutBuf}\n--- stderr ---\n${stderrBuf}`,
        );
      }
      await new Promise((r) => setTimeout(r, 50));
    }
  } catch (err) {
    await close();
    throw err;
  }

  return {
    baseUrl: `http://127.0.0.1:${iso.port}`,
    wsUrl: `ws://127.0.0.1:${iso.port}/ws`,
    port: iso.port,
    dbPath: iso.dbPath,
    dir: iso.dir,
    stdout: () => stdoutBuf,
    stderr: () => stderrBuf,
    close,
    control: (command) => new Promise((resolve, reject) => {
      if (!bootstrap) { reject(new Error('Test controls require an explicit test bootstrap')); return; }
      const requestId = randomBytes(8).toString('hex');
      const receive = (message: any) => {
        if (message?.requestId !== requestId) return;
        clearTimeout(timer); child.off('message', receive);
        if (message.error) reject(new Error(message.error)); else resolve(message.result);
      };
      const timer = setTimeout(() => { child.off('message', receive); reject(new Error('Test control timed out')); }, 20000);
      child.on('message', receive); child.send({scope:'b5-test',requestId,command});
    }),
  };
}

export async function spawnIsolatedServer(extraEnv?: Record<string, string>, bootstrap?: URL): Promise<IsolatedServer> {
  try {
    return await attemptSpawnServer(extraEnv, bootstrap);
  } catch (err) {
    if ((err as Error & { isAddrInUse?: boolean }).isAddrInUse) {
      return await attemptSpawnServer(extraEnv, bootstrap);
    }
    throw err;
  }
}

// ============================================================================
// WebSocket & SIWS Opaque-Box Client
// ============================================================================

interface JsonWaiter {
  pred: (msg: Record<string, unknown>) => boolean;
  desc: string;
  resolve: (msg: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

interface BinWaiter {
  resolve: (data: Uint8Array) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

export class WsClient {
  private readonly ws: WebSocket;
  private readonly jsonQueue: Record<string, unknown>[] = [];
  private readonly binQueue: Uint8Array[] = [];
  private readonly lastSeen: Record<string, unknown>[] = [];
  private readonly jsonWaiters: JsonWaiter[] = [];
  private readonly binWaiters: BinWaiter[] = [];
  private opened = false;
  private closedInfo: { code: number; reason: string } | null = null;
  private lastError: Error | null = null;
  private readonly openPromise: Promise<void>;
  private readonly closePromise: Promise<void>;

  constructor(wsUrl: string) {
    this.ws = new WebSocket(wsUrl);

    this.openPromise = new Promise<void>((resolveOpen, rejectOpen) => {
      const onOpen = () => {
        this.opened = true;
        cleanupOpen();
        resolveOpen();
      };
      const onErr = (err: Error) => {
        this.lastError = err;
        cleanupOpen();
        rejectOpen(err);
      };
      const onClose = (code: number, reason: Buffer) => {
        cleanupOpen();
        rejectOpen(new Error(`WebSocket closed before open (code=${code}, reason=${reason.toString("utf8")})`));
      };
      const cleanupOpen = () => {
        this.ws.off("open", onOpen);
        this.ws.off("error", onErr);
        this.ws.off("close", onClose);
      };
      this.ws.on("open", onOpen);
      this.ws.on("error", onErr);
      this.ws.on("close", onClose);
    });
    // Prevent unhandled rejection if caller awaits ready() later or fails elsewhere
    this.openPromise.catch(() => {});

    this.closePromise = new Promise<void>((resolveClose) => {
      this.ws.on("close", (code: number, reason: Buffer) => {
        this.closedInfo = { code, reason: reason.toString("utf8") };
        this.rejectAllWaiters(
          new Error(
            `WebSocket closed (code=${code}, reason="${this.closedInfo.reason}") while waiting. Last seen: ${this.formatLastSeen()}`,
          ),
        );
        resolveClose();
      });
    });

    this.ws.on("error", (err: Error) => {
      this.lastError = err;
    });

    this.ws.on("message", (data: RawData, isBinary: boolean) => {
      if (isBinary) {
        const buf = Array.isArray(data)
          ? Buffer.concat(data)
          : data instanceof ArrayBuffer
            ? Buffer.from(data)
            : data;
        const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
        const w = this.binWaiters.shift();
        if (w) {
          clearTimeout(w.timer);
          w.resolve(bytes);
        } else {
          this.binQueue.push(bytes);
        }
        return;
      }

      let parsed: Record<string, unknown>;
      const text = typeof data === "string" ? data : data.toString("utf8");
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = { t: "__raw_text__", text };
      }

      this.lastSeen.push(parsed);
      if (this.lastSeen.length > 25) this.lastSeen.shift();

      const idx = this.jsonWaiters.findIndex((w) => w.pred(parsed));
      if (idx !== -1) {
        const [waiter] = this.jsonWaiters.splice(idx, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(parsed);
      } else {
        this.jsonQueue.push(parsed);
      }
    });
  }

  static async connect(wsUrl: string, timeoutMs = 5000): Promise<WsClient> {
    const client = new WsClient(wsUrl);
    await client.ready(timeoutMs);
    return client;
  }

  async ready(timeoutMs = 5000): Promise<this> {
    if (this.opened && this.ws.readyState === WebSocket.OPEN) return this;
    await Promise.race([
      this.openPromise,
      new Promise<never>((_, rej) =>
        setTimeout(() => rej(new Error(`Timed out after ${timeoutMs}ms opening WebSocket`)), timeoutMs),
      ),
    ]);
    return this;
  }

  get isOpen(): boolean {
    return this.ws.readyState === WebSocket.OPEN;
  }

  private formatLastSeen(): string {
    if (this.lastSeen.length === 0) return "[]";
    return JSON.stringify(this.lastSeen.slice(-10));
  }

  private rejectAllWaiters(err: Error): void {
    while (this.jsonWaiters.length > 0) {
      const w = this.jsonWaiters.shift()!;
      clearTimeout(w.timer);
      w.reject(err);
    }
    while (this.binWaiters.length > 0) {
      const w = this.binWaiters.shift()!;
      clearTimeout(w.timer);
      w.reject(err);
    }
  }

  sendRaw(msg: Record<string, unknown>): void {
    assert.equal(
      this.ws.readyState,
      WebSocket.OPEN,
      `Cannot sendRaw when WebSocket is not OPEN (readyState=${this.ws.readyState}, closed=${JSON.stringify(this.closedInfo)})`,
    );
    this.ws.send(JSON.stringify(msg));
  }

  async waitForMsg<T extends Record<string, unknown> = Record<string, unknown>>(
    predicateOrType: string | ((msg: Record<string, unknown>) => boolean),
    timeoutMs = 5000,
  ): Promise<T> {
    const pred =
      typeof predicateOrType === "string"
        ? (m: Record<string, unknown>) => m.t === predicateOrType
        : predicateOrType;
    const desc = typeof predicateOrType === "string" ? `type="${predicateOrType}"` : "predicate";

    const queuedIdx = this.jsonQueue.findIndex(pred);
    if (queuedIdx !== -1) {
      const [item] = this.jsonQueue.splice(queuedIdx, 1);
      return item as T;
    }

    if (this.closedInfo) {
      throw new Error(
        `WebSocket already closed (code=${this.closedInfo.code}, reason="${this.closedInfo.reason}") before receiving ${desc}. Last seen: ${this.formatLastSeen()}`,
      );
    }

    return await new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.jsonWaiters.indexOf(waiter);
        if (idx !== -1) this.jsonWaiters.splice(idx, 1);
        reject(
          new Error(
            `Timed out after ${timeoutMs}ms waiting for WS message (${desc}).${
              this.lastError ? ` Last error: ${this.lastError.message}.` : ""
            } Last seen (${this.lastSeen.length}): ${this.formatLastSeen()}`,
          ),
        );
      }, timeoutMs);
      const waiter: JsonWaiter = {
        pred,
        desc,
        resolve: (m) => resolve(m as T),
        reject,
        timer,
      };
      this.jsonWaiters.push(waiter);
    });
  }

  async waitForBin(timeoutMs = 5000): Promise<Uint8Array> {
    const queued = this.binQueue.shift();
    if (queued) return queued;
    if (this.closedInfo) {
      throw new Error(
        `WebSocket already closed (code=${this.closedInfo.code}, reason="${this.closedInfo.reason}") before receiving binary frame.`,
      );
    }
    return await new Promise<Uint8Array>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.binWaiters.indexOf(waiter);
        if (idx !== -1) this.binWaiters.splice(idx, 1);
        reject(new Error(`Timed out after ${timeoutMs}ms waiting for binary WS frame.`));
      }, timeoutMs);
      const waiter: BinWaiter = { resolve, reject, timer };
      this.binWaiters.push(waiter);
    });
  }

  async waitForError(code?: string, timeoutMs = 5000): Promise<Record<string, unknown>> {
    return await this.waitForMsg(
      (m) => m.t === "error" && (code === undefined || m.code === code),
      timeoutMs,
    );
  }

  drain(): { json: Record<string, unknown>[]; bin: Uint8Array[] } {
    const json = this.jsonQueue.splice(0, this.jsonQueue.length);
    const bin = this.binQueue.splice(0, this.binQueue.length);
    return { json, bin };
  }

  async close(timeoutMs = 2000): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    try {
      if (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN) {
        this.ws.close();
      }
    } catch {
      try {
        this.ws.terminate();
      } catch {
        /* ignore */
      }
    }
    await Promise.race([
      this.closePromise,
      new Promise<void>((r) => {
        setTimeout(() => {
          try {
            this.ws.terminate();
          } catch {
            /* ignore */
          }
          r();
        }, timeoutMs);
      }),
    ]);
  }
}

export interface TestKeypair {
  pubkey: string;
  secretKey: Uint8Array;
}

export function createTestKeypair(): TestKeypair {
  const kp = nacl.sign.keyPair();
  return {
    pubkey: bs58.encode(kp.publicKey),
    secretKey: kp.secretKey,
  };
}

export async function connectWithSiws(
  wsUrl: string,
  keypair?: TestKeypair,
  fid?: string,
): Promise<{ client: WsClient; pubkey: string; token: string }> {
  const kp = keypair ?? createTestKeypair();
  const client = await WsClient.connect(wsUrl);
  try {
    await client.waitForMsg("welcome");
    client.sendRaw({ t: "siwsNonce", ...(fid ? { fid } : {}) });
    const nonceMsg = await client.waitForMsg<{ t: "siwsNonce"; nonce: string; message: string }>("siwsNonce");
    assert.equal(typeof nonceMsg.message, "string", "siwsNonce response missing message");
    const message = nonceMsg.message.replace("{PUBKEY}", kp.pubkey);
    const sigBytes = nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey);
    const signature = bs58.encode(sigBytes);
    client.sendRaw({
      t: "siwsVerify",
      pubkey: kp.pubkey,
      message,
      signature,
      ...(fid ? { fid } : {}),
    });
    const okMsg = await client.waitForMsg<{ t: "siwsOk"; pubkey: string; token: string }>("siwsOk");
    assert.equal(okMsg.pubkey, kp.pubkey, "siwsOk pubkey mismatch");
    assert.ok(typeof okMsg.token === "string" && okMsg.token.length > 0, "siwsOk missing token");
    return { client, pubkey: okMsg.pubkey, token: okMsg.token };
  } catch (err) {
    await client.close();
    throw err;
  }
}

export async function httpJson<T = unknown>(
  url: string,
  init?: RequestInit,
): Promise<{ status: number; ok: boolean; headers: Headers; data: T }> {
  const res = await fetch(url, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(8000),
  });
  const text = await res.text();
  let data: T;
  try {
    data = JSON.parse(text) as T;
  } catch {
    throw new Error(`httpJson(${url}) returned invalid JSON (status=${res.status}): ${text.slice(0, 300)}`);
  }
  return { status: res.status, ok: res.ok, headers: res.headers, data };
}

export async function httpText(
  url: string,
  init?: RequestInit,
): Promise<{ status: number; ok: boolean; headers: Headers; text: string }> {
  const res = await fetch(url, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(8000),
  });
  const text = await res.text();
  return { status: res.status, ok: res.ok, headers: res.headers, text };
}

// ============================================================================
// Typecheck-Safe Dynamic Module & CLI / RPC / WSL Helpers
// ============================================================================

export async function loadModule<T extends Record<string, unknown> = Record<string, unknown>>(
  relFromRepoRoot: string,
): Promise<T> {
  const abs = resolve(REPO_ROOT, relFromRepoRoot);
  if (!existsSync(abs)) {
    throw new assert.AssertionError({
      message: `Missing module file: ${relFromRepoRoot} (resolved: ${abs})`,
    });
  }
  return (await import(pathToFileURL(abs).href)) as T;
}

export function requireExport<T = unknown>(mod: Record<string, unknown>, name: string, ctx?: string): T {
  if (!mod || typeof mod !== "object" || !(name in mod) || mod[name] === undefined) {
    const avail = mod && typeof mod === "object" ? Object.keys(mod).join(", ") : String(mod);
    throw new assert.AssertionError({
      message: `Missing export "${name}"${ctx ? ` in ${ctx}` : ""}; available exports: [${avail}]`,
    });
  }
  return mod[name] as T;
}

export async function runCli(
  cmd: string,
  args: string[],
  opts?: { cwd?: string; env?: Record<string, string>; timeoutMs?: number },
): Promise<{ code: number; stdout: string; stderr: string }> {
  const timeoutMs = opts?.timeoutMs ?? 30_000;
  return await new Promise((resolveCli, rejectCli) => {
    const child = spawn(cmd, args, {
      cwd: opts?.cwd ?? REPO_ROOT,
      env: opts?.env ? { ...process.env, ...opts.env } : process.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32",
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    child.stdout?.on("data", (d: Buffer) => {
      stdout += d.toString("utf8");
    });
    child.stderr?.on("data", (d: Buffer) => {
      stderr += d.toString("utf8");
    });

    const timer = setTimeout(() => {
      timedOut = true;
      void (async () => {
        if (process.platform === "win32") {
          await killProcessTree(child.pid);
        } else if (child.pid) {
          try {
            process.kill(-child.pid, "SIGKILL");
          } catch {
            try {
              child.kill("SIGKILL");
            } catch {
              /* ignore */
            }
          }
        }
      })();
    }, timeoutMs);

    child.on("error", (err) => {
      clearTimeout(timer);
      rejectCli(err);
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      if (timedOut) {
        rejectCli(
          new Error(
            `CLI timed out after ${timeoutMs}ms: ${cmd} ${args.join(" ")}\n--- stdout ---\n${stdout}\n--- stderr ---\n${stderr}`,
          ),
        );
        return;
      }
      resolveCli({ code: code ?? 1, stdout, stderr });
    });
  });
}

export async function devnetRpc<T = unknown>(
  method: string,
  params: unknown[] = [],
  rpcUrl = "https://api.devnet.solana.com",
): Promise<T> {
  const { status, data } = await httpJson<{ jsonrpc?: string; result?: T; error?: { code?: number; message?: string } }>(
    rpcUrl,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (status >= 400 || data.error) {
    throw new Error(
      `Solana RPC error (${method}, status=${status}): ${JSON.stringify(data.error ?? data)}`,
    );
  }
  return data.result as T;
}

export async function execWsl(
  bashCmd: string,
  timeoutMs = 15_000,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return await runCli("wsl", ["--", "bash", "-lc", bashCmd], { timeoutMs });
}

export function openSqlite(
  dbPath: string,
  opts?: boolean | { readOnly?: boolean; timeout?: number },
): DatabaseSync {
  const normalized =
    typeof opts === "boolean" ? { readOnly: opts, timeout: 3000 } : { timeout: 3000, ...(opts ?? {}) };
  return new DatabaseSync(dbPath, normalized);
}
