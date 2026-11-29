import { DEFAULT_STREAMER_POLICY, DONATE_EVENTS, EVENTS, type C2S, type S2C, type StreamerPolicy } from "@bb/shared";
import { tr } from "../../i18n/i18n";
import { icon } from "../icons";
import "../../styles/creator.css";

/** Host controls stay available in both the lobby and the running match. */
export class CreatorPanel {
  private trigger = document.createElement("button");
  private dialog = document.createElement("dialog");
  private connectedPlatforms = new Set<string>();
  private authenticated = false;
  private balanceLamports = 0;
  private policy: StreamerPolicy = { ...DEFAULT_STREAMER_POLICY, disabledEvents: [] };
  constructor(private send: (message: C2S) => void, onOpenChange: (open: boolean) => void, connectWallet: () => void) {
    this.trigger.id = "creator-open"; this.trigger.className = "cp-open"; this.trigger.type = "button"; this.trigger.hidden = true;
    this.trigger.innerHTML = `${icon("gear", 16)}<span>Studio streamer</span>`;
    this.dialog.id = "creator-panel"; this.dialog.className = "creator-panel"; this.dialog.setAttribute("aria-labelledby", "creator-panel-title");
    this.dialog.innerHTML = `
      <header class="cp-header"><h2 id="creator-panel-title">${icon("gear")} Studio streamer</h2><button type="button" data-creator-close>Đóng</button></header>
      <p class="cp-note">Kết nối livestream hoặc thử tương tác trước khi lên sóng. Các nút thử không tạo doanh thu.</p>
      <div class="cp-providers">${(["tiktok", "twitch"] as const).map(platform => `
        <fieldset><legend>${platform === "tiktok" ? "TikTok Live" : "Twitch"}</legend>
          <label for="cp-${platform}">Tên kênh</label>
          <input class="cp-input" id="cp-${platform}" data-stream-handle="${platform}" maxlength="32" autocomplete="off" placeholder="${platform === "tiktok" ? "@username" : "channel"}" />
          <div class="cp-actions"><button type="button" class="primary" data-stream-connect="${platform}">Kết nối</button><button type="button" data-stream-disconnect="${platform}">Ngắt</button></div>
          <p class="cp-state" data-stream-state="${platform}" role="status">Chưa kết nối</p>
        </fieldset>`).join("")}</div>
      <div class="cp-actions cp-tests"><button type="button" data-stream-test="gift">${icon("star", 16)} Test Gift</button><button type="button" data-stream-test="bits">${icon("coin", 16)} Test Bits</button><button type="button" data-stream-test="drop">${icon("chest", 16)} Test Drop</button></div>
      <p data-stream-queue role="status"></p>
      <section class="cp-creator"><h3>Creator &amp; doanh thu</h3>
        <button type="button" data-creator-auth>Kết nối ví để đăng ký Creator</button>
        <form data-creator-register hidden><label for="cp-creator-code">Mã Creator · 3–16 ký tự A–Z, 0–9, _</label><div class="cp-actions"><input class="cp-input" id="cp-creator-code" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" required autocomplete="off"/><button type="submit">Đăng ký mã</button></div></form>
        <div data-creator-dashboard hidden><p data-creator-revenue role="status"></p><div class="cp-actions"><button type="button" data-creator-refresh>Làm mới doanh thu</button><button type="button" class="ok" data-creator-withdraw disabled>${icon("wallet", 14)} Rút SOL</button></div><p data-creator-withdraw-res role="status"></p>
          <label for="cp-share-url">Link giới thiệu</label><div class="cp-actions"><input class="cp-input" id="cp-share-url" readonly/><button type="button" data-copy="cp-share-url">Chép link</button></div>
          <label for="cp-overlay-url">Link OBS riêng tư · giữ kín khóa</label><div class="cp-actions"><input class="cp-input" id="cp-overlay-url" readonly/><button type="button" data-copy="cp-overlay-url">Chép link OBS</button></div>
          <fieldset class="cp-policy"><legend>Điều phối stream</legend><div class="cp-actions">
            <button type="button" data-policy-toggle="paused" aria-pressed="false">Giữ hàng đợi</button>
            <button type="button" data-policy-toggle="safeLast30s" aria-pressed="true">Safe Mode 30 giây cuối</button>
            <button type="button" data-policy-toggle="ttsEnabled" aria-pressed="true">Giọng đọc OBS</button>
          </div><p>Sự kiện được phép chạy</p><div class="cp-actions">${DONATE_EVENTS.map(id => `<button type="button" data-policy-event="${id}" aria-pressed="true">${EVENTS[id].name}</button>`).join("")}</div>
          <form data-policy-numbers><div class="cp-providers"><label for="cp-min-alert">Alert tối thiểu (USD)<input class="cp-input" type="number" id="cp-min-alert" min="0" max="10000" step="0.1" value="0.5"/></label><label for="cp-drop-hype">Hype để thả rương<input class="cp-input" type="number" id="cp-drop-hype" min="10" max="100" step="1" value="100"/></label></div><button type="submit">Lưu ngưỡng</button></form></fieldset>
        </div></section><p data-stream-error role="alert"></p>`;
    document.body.append(this.trigger, this.dialog);
    this.trigger.onclick = () => { if (!this.dialog.open) { this.dialog.showModal(); onOpenChange(true); this.send({ t: "streamGetStatus" }); if (this.authenticated) this.send({ t: "creatorGetDashboard" }); } };
    this.dialog.addEventListener("close", () => onOpenChange(false));
    this.dialog.querySelector<HTMLButtonElement>("[data-creator-close]")!.onclick = () => this.dialog.close();
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-stream-connect]").forEach(button => button.onclick = () => {
      const platform = button.dataset.streamConnect as "tiktok" | "twitch";
      const handle = this.dialog.querySelector<HTMLInputElement>(`[data-stream-handle="${platform}"]`)!.value.trim();
      if (handle) { this.dialog.querySelector("[data-stream-error]")!.textContent = ""; this.send({ t: "streamConnect", platform, handle }); }
    });
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-stream-disconnect]").forEach(button => button.onclick = () =>
      this.send({ t: "streamDisconnect", platform: button.dataset.streamDisconnect as "tiktok" | "twitch" }));
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-stream-test]").forEach(button => button.onclick = () => {
      const kind = button.dataset.streamTest;
      this.send({ t: "streamTestTrigger", platform: kind === "bits" ? "twitch" : "tiktok", senderName: "Khán giả thử",
        action: kind === "gift" ? "cheer_burst" : kind === "drop" ? "stream_drop" : "trigger_event",
        preferredEvent: kind === "bits" ? "ice_floor" : undefined, valueUsdEst: kind === "gift" ? 0.05 : 5, rawLabel: `Test ${kind}` });
    });
    this.dialog.querySelector<HTMLButtonElement>("[data-creator-auth]")!.onclick = connectWallet;
    this.dialog.querySelector<HTMLFormElement>("[data-creator-register]")!.onsubmit = e => {
      e.preventDefault(); this.send({ t: "creatorRegisterCode", code: this.dialog.querySelector<HTMLInputElement>("#cp-creator-code")!.value.trim().toUpperCase() });
    };
    this.dialog.querySelector<HTMLButtonElement>("[data-creator-refresh]")!.onclick = () => this.send({ t: "creatorGetDashboard" });
    this.dialog.querySelector<HTMLButtonElement>("[data-creator-withdraw]")!.onclick = () => {
      if (this.balanceLamports < 10_000_000) return;
      const btn = this.dialog.querySelector<HTMLButtonElement>("[data-creator-withdraw]")!;
      btn.disabled = true;
      this.dialog.querySelector("[data-stream-error]")!.textContent = "";
      this.dialog.querySelector("[data-creator-withdraw-res]")!.textContent = "Đang gửi giao dịch rút SOL lên Solana…";
      this.send({ t: "creatorWithdraw", amountLamports: this.balanceLamports });
    };
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach(button => button.onclick = () => {
      const input = this.dialog.querySelector<HTMLInputElement>(`#${button.dataset.copy}`)!;
      if (!input.value) return;
      void navigator.clipboard?.writeText(input.value).catch(() => { input.select(); });
    });
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-policy-toggle]").forEach(button => button.onclick = () => {
      const field = button.dataset.policyToggle as "paused" | "safeLast30s" | "ttsEnabled";
      this.send({ t: "creatorUpdatePolicy", policy: { [field]: !this.policy[field] } });
    });
    this.dialog.querySelectorAll<HTMLButtonElement>("[data-policy-event]").forEach(button => button.onclick = () => {
      const id = button.dataset.policyEvent as typeof DONATE_EVENTS[number];
      const disabledEvents = this.policy.disabledEvents.includes(id) ? this.policy.disabledEvents.filter(e => e !== id) : [...this.policy.disabledEvents, id];
      this.send({ t: "creatorUpdatePolicy", policy: { disabledEvents } });
    });
    this.dialog.querySelector<HTMLFormElement>("[data-policy-numbers]")!.onsubmit = e => {
      e.preventDefault(); this.send({ t: "creatorUpdatePolicy", policy: { minAlertUsd: Number(this.dialog.querySelector<HTMLInputElement>("#cp-min-alert")!.value), dropHypeThreshold: Number(this.dialog.querySelector<HTMLInputElement>("#cp-drop-hype")!.value) } });
    };
  }
  get isOpen() { return this.dialog.open; }
  setHost(host: boolean) {
    this.trigger.hidden = !host;
    if (!host) { this.connectedPlatforms.clear(); this.trigger.querySelector("span")!.textContent = "Studio streamer"; if (this.dialog.open) this.dialog.close(); }
  }
  onMsg(message: S2C) {
    if (message.t === "welcome" || (message.t === "error" && ["SIWS_EXPIRED", "NEED_WALLET"].includes(message.code))) {
      this.authenticated = false; this.dialog.querySelector<HTMLElement>("[data-creator-auth]")!.hidden = false;
      this.dialog.querySelector<HTMLElement>("[data-creator-register]")!.hidden = true;
      this.dialog.querySelector<HTMLElement>("[data-creator-dashboard]")!.hidden = true;
    } else if (message.t === "siwsOk") {
      this.authenticated = true; this.dialog.querySelector<HTMLElement>("[data-creator-auth]")!.hidden = true;
      this.dialog.querySelector<HTMLElement>("[data-creator-register]")!.hidden = false;
      this.dialog.querySelector<HTMLElement>("[data-creator-dashboard]")!.hidden = true;
      if (this.dialog.open) this.send({ t: "creatorGetDashboard" });
    } else if (message.t === "creatorDashboard") {
      this.policy = message.policy;
      this.balanceLamports = message.balanceLamports;
      this.dialog.querySelector<HTMLElement>("[data-creator-register]")!.hidden = true;
      this.dialog.querySelector<HTMLElement>("[data-creator-dashboard]")!.hidden = false;
      this.dialog.querySelector<HTMLElement>("[data-stream-error]")!.textContent = "";
      this.dialog.querySelector<HTMLElement>("[data-creator-revenue]")!.textContent = `${message.code} · Có thể rút: ${(message.balanceLamports / 1e9).toFixed(6)} SOL · Donate: ${(message.totalDonateLamports / 1e9).toFixed(6)} SOL · Hoa hồng: ${(message.totalAffiliateLamports / 1e9).toFixed(6)} SOL · ${message.activeReferrals} lượt giới thiệu`;
      const wdBtn = this.dialog.querySelector<HTMLButtonElement>("[data-creator-withdraw]");
      if (wdBtn) wdBtn.disabled = message.balanceLamports < 10_000_000;
      this.dialog.querySelector<HTMLInputElement>("#cp-share-url")!.value = message.shareUrl;
      this.dialog.querySelector<HTMLInputElement>("#cp-overlay-url")!.value = message.overlayUrl;
      this.dialog.querySelectorAll<HTMLButtonElement>("[data-policy-toggle]").forEach(button => { button.setAttribute("aria-pressed", String(this.policy[button.dataset.policyToggle as "paused" | "safeLast30s" | "ttsEnabled"])); });
      this.dialog.querySelectorAll<HTMLButtonElement>("[data-policy-event]").forEach(button => { button.setAttribute("aria-pressed", String(!this.policy.disabledEvents.includes(button.dataset.policyEvent as typeof DONATE_EVENTS[number]))); });
      this.dialog.querySelector<HTMLInputElement>("#cp-min-alert")!.value = String(message.policy.minAlertUsd);
      this.dialog.querySelector<HTMLInputElement>("#cp-drop-hype")!.value = String(message.policy.dropHypeThreshold);
    } else if (message.t === "creatorWithdrawn") {
      this.balanceLamports = message.balanceLamports;
      const wdBtn = this.dialog.querySelector<HTMLButtonElement>("[data-creator-withdraw]");
      if (wdBtn) wdBtn.disabled = message.balanceLamports < 10_000_000;
      const resEl = this.dialog.querySelector<HTMLElement>("[data-creator-withdraw-res]");
      if (resEl) {
        resEl.textContent = "";
        const txt = document.createTextNode(`Đã rút ${(message.amountLamports / 1e9).toFixed(4)} SOL · `);
        const a = document.createElement("a");
        a.href = message.explorerUrl;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "Xem trên Solana Explorer ↗";
        resEl.append(txt, a);
      }
    } else if (message.t === "streamStatus") {
      if (message.state === "connected") this.connectedPlatforms.add(message.platform); else this.connectedPlatforms.delete(message.platform);
      this.trigger.querySelector("span")!.textContent = this.connectedPlatforms.size ? "LIVE · Studio streamer" : "Studio streamer";
      const target = this.dialog.querySelector(`[data-stream-state="${message.platform}"]`);
      const labels = { connecting: "Đang kết nối…", connected: "Đã kết nối", disconnected: "Chưa kết nối", error: "Không kết nối được" };
      if (target) target.textContent = tr(message.message ?? labels[message.state]);
    } else if (message.t === "chaosQueue") {
      this.dialog.querySelector("[data-stream-queue]")!.textContent = `${tr("Hàng đợi")}: ${message.items.length} · ${tr("Chờ")}: ${message.cooldownLeftSec}s`;
    } else if (message.t === "error" && (message.code.startsWith("STREAM_") || message.code.startsWith("CREATOR_"))) {
      this.dialog.querySelector("[data-stream-error]")!.textContent = tr(message.msg);
    }
  }
}
