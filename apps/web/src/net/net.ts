import { applyDelta, DELTA_TAG, decodeSnapshot, SNAP_TAG, type C2S, type RosterEntry, type S2C } from "@bb/shared";
import { getServerWsUrl } from "../services/mobile";

export class Net {
  private ws: WebSocket | null = null;
  private opening: Promise<void> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private retryDelay = 2000;
  private lastBin: Uint8Array | null = null;
  private handlers: ((m: S2C) => void)[] = [];
  get open() { return this.ws?.readyState === WebSocket.OPEN; }
  private roster: RosterEntry[] = [];
  bytesIn = 0;

  connect() {
    if (this.open) return Promise.resolve();
    if (this.opening) return this.opening;
    // A socket being closed still owns the connection until its close event.
    if (this.ws || !navigator.onLine) return Promise.resolve();
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    let socket: WebSocket;
    try {
      socket = new WebSocket(getServerWsUrl());
    } catch (error) {
      this.scheduleRetry();
      return Promise.reject(error);
    }
    this.ws = socket;
    this.lastBin = null;
    this.roster = [];
    socket.binaryType = "arraybuffer";
    this.opening = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => socket.close(), 8000);
      socket.onopen = () => {
        if (this.ws !== socket) return;
        clearTimeout(timeout);
        this.opening = null;
        document.dispatchEvent(new Event('bb:connection'));
        resolve();
      };
      socket.onclose = () => {
        if (this.ws !== socket) return;
        clearTimeout(timeout);
        this.ws = null;
        this.opening = null;
        document.dispatchEvent(new Event('bb:connection'));
        reject(new Error("Không kết nối được server"));
        this.scheduleRetry();
        this.handlers.forEach((h) => h({ t: "error", code: "DISCONNECTED", msg: "Mất kết nối server" }));
      };
      socket.onmessage = (e) => {
        if (this.ws !== socket) return;
        let m: S2C;
        if (e.data instanceof ArrayBuffer) {
          this.bytesIn += e.data.byteLength;
          const raw = new Uint8Array(e.data), tag = raw[0];
          let full: Uint8Array;
          if (tag === SNAP_TAG) full = raw;
          else if (tag === DELTA_TAG && this.lastBin) full = applyDelta(this.lastBin, raw); // D1: gói delta so với gói trước của kết nối này
          else return;
          this.lastBin = full;
          m = decodeSnapshot(full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength) as ArrayBuffer, this.roster);
        } else {
          this.bytesIn += e.data.length;
          m = JSON.parse(e.data) as S2C;
          if (m.t === "roster") { this.roster = m.entries; return; }
          if (m.t === "welcome") this.retryDelay = 2000;
        }
        this.handlers.forEach((h) => h(m));
      };
    });
    return this.opening;
  }

  private scheduleRetry() {
    if (this.retryTimer !== undefined || !navigator.onLine) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      void this.connect().catch(() => {});
    }, this.retryDelay);
    this.retryDelay = Math.min(8000, this.retryDelay * 2);
  }

  on(h: (m: S2C) => void) { this.handlers.push(h); }
  send(m: C2S) {
    const socket = this.ws;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m));
  }
}
