import type { C2S, S2C } from "@bb/shared";

export class Net {
  private ws!: WebSocket;
  private handlers: ((m: S2C) => void)[] = [];
  open = false;

  connect() {
    const url = import.meta.env.VITE_SERVER_URL ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    return new Promise<void>((resolve, reject) => {
      this.ws = new WebSocket(url);
      this.ws.onopen = () => { this.open = true; resolve(); };
      this.ws.onerror = () => reject(new Error("Không kết nối được server"));
      this.ws.onclose = () => { this.open = false; this.handlers.forEach((h) => h({ t: "error", code: "DISCONNECTED", msg: "Mất kết nối server" })); };
      this.ws.onmessage = (e) => {
        const m = JSON.parse(e.data) as S2C;
        this.handlers.forEach((h) => h(m));
      };
    });
  }

  on(h: (m: S2C) => void) { this.handlers.push(h); }
  send(m: C2S) { if (this.open) this.ws.send(JSON.stringify(m)); }
}
