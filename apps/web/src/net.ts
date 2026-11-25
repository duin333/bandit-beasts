import { applyDelta, DELTA_TAG, decodeSnapshot, SNAP_TAG, type C2S, type RosterEntry, type S2C } from "@bb/shared";

export class Net {
  private ws!: WebSocket;
  private lastBin: Uint8Array | null = null;
  private handlers: ((m: S2C) => void)[] = [];
  open = false;
  private roster: RosterEntry[] = [];
  bytesIn = 0;

  connect() {
    const url = import.meta.env.VITE_SERVER_URL ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    return new Promise<void>((resolve, reject) => {
      this.ws = new WebSocket(url);
      this.lastBin = null;
      this.ws.binaryType = "arraybuffer";
      this.ws.onopen = () => { this.open = true; resolve(); };
      this.ws.onerror = () => reject(new Error("Không kết nối được server"));
      this.ws.onclose = () => {
        this.open = false;
        this.handlers.forEach((h) => h({ t: "error", code: "DISCONNECTED", msg: "Mất kết nối server" }));
        setTimeout(() => {
          if (!this.open) {
            this.connect().catch(() => {});
          }
        }, 2000);
      };
      this.ws.onmessage = (e) => {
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
        }
        this.handlers.forEach((h) => h(m));
      };
    });
  }

  on(h: (m: S2C) => void) { this.handlers.push(h); }
  send(m: C2S) { if (this.open) this.ws.send(JSON.stringify(m)); }
}
