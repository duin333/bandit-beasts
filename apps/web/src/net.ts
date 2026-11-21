import { decodeSnapshot, SNAP_TAG, type C2S, type RosterEntry, type S2C } from "@bb/shared";

export class Net {
  private ws!: WebSocket;
  private handlers: ((m: S2C) => void)[] = [];
  open = false;
  private roster: RosterEntry[] = [];
  bytesIn = 0;

  connect() {
    const url = import.meta.env.VITE_SERVER_URL ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    return new Promise<void>((resolve, reject) => {
      this.ws = new WebSocket(url);
      this.ws.binaryType = "arraybuffer";
      this.ws.onopen = () => { this.open = true; resolve(); };
      this.ws.onerror = () => reject(new Error("Không kết nối được server"));
      this.ws.onclose = () => { this.open = false; this.handlers.forEach((h) => h({ t: "error", code: "DISCONNECTED", msg: "Mất kết nối server" })); };
      this.ws.onmessage = (e) => {
        let m: S2C;
        if (e.data instanceof ArrayBuffer) {
          this.bytesIn += e.data.byteLength;
          if (new Uint8Array(e.data)[0] !== SNAP_TAG) return;
          m = decodeSnapshot(e.data, this.roster);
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
