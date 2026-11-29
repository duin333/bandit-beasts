import { EVENTS, type C2S, type S2C } from "@bb/shared";
import { tr } from "../../i18n/i18n";
import { icon } from "../icons";
import "../../styles/stream-panel.css";

/** Host controls stay available in both the lobby and the running match. */
export class StreamPanel {
  private trigger = document.createElement("button");
  private dialog = document.createElement("dialog");
  private connectedPlatforms = new Set<string>();
  private voteOpen = false;
  private playing = false;
  constructor(private send: (message: C2S) => void, onOpenChange: (open: boolean) => void) {
    this.trigger.id = "creator-open"; this.trigger.className = "cp-open"; this.trigger.type = "button"; this.trigger.hidden = true;
    this.trigger.innerHTML = `${icon("gear", 16)}<span>${tr("Studio streamer")}</span>`;
    this.dialog.id = "creator-panel"; this.dialog.className = "creator-panel k-panel"; this.dialog.setAttribute("aria-labelledby", "creator-panel-title");
    this.dialog.innerHTML = `
      <header class="cp-header"><h2 id="creator-panel-title">${icon("gear")} ${tr("Studio streamer")}</h2><button type="button" data-creator-close>${tr("Đóng")}</button></header>
      <p class="cp-note">${tr("Kết nối livestream hoặc thử tương tác trước khi lên sóng. Các nút thử không tạo doanh thu.")}</p>
      <div class="cp-providers">${(["tiktok", "twitch"] as const).map(platform => `
        <fieldset><legend>${platform === "tiktok" ? "TikTok Live" : "Twitch"}</legend>
          <label for="cp-${platform}">${tr("Tên kênh")}</label>
          <input class="cp-input" id="cp-${platform}" data-stream-handle="${platform}" maxlength="32" autocomplete="off" placeholder="${platform === "tiktok" ? "@username" : "channel"}" />
          <div class="cp-actions"><button type="button" class="primary" data-stream-connect="${platform}">${tr("Kết nối")}</button><button type="button" data-stream-disconnect="${platform}">${tr("Ngắt")}</button></div>
          <p class="cp-state" data-stream-state="${platform}" role="status">${tr("Chưa kết nối")}</p>
        </fieldset>`).join("")}</div>
      <div class="cp-actions cp-tests"><button type="button" data-stream-test="gift">${icon("star", 16)} ${tr("Thử quà tặng")}</button><button type="button" data-stream-test="bits">${icon("coin", 16)} ${tr("Thử Bits")}</button><button type="button" data-stream-test="drop">${icon("chest", 16)} ${tr("Thử thả rương")}</button></div>
      <p data-stream-queue role="status"></p>
      <div class="cp-actions"><button type="button" data-stream-open-vote disabled>${tr("Mở vote chat")}</button></div>
      <p data-stream-vote role="status" hidden></p>
      <p data-stream-error role="alert"></p>`;
    document.body.append(this.trigger, this.dialog);
    this.trigger.onclick = () => { if (!this.dialog.open) { this.dialog.showModal(); onOpenChange(true); this.send({ t: "streamGetStatus" }); } };
    this.dialog.addEventListener("close", () => onOpenChange(false));
    this.dialog.querySelector<HTMLButtonElement>("[data-creator-close]")!.onclick = () => this.dialog.close();
    this.dialog.querySelector<HTMLButtonElement>("[data-stream-open-vote]")!.onclick = () => {
      this.dialog.querySelector("[data-stream-error]")!.textContent = "";
      this.send({ t: "streamOpenVote" });
    };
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
        preferredEvent: kind === "bits" ? "ice_floor" : undefined, valueUsdEst: kind === "gift" ? 1 : 5, rawLabel: `Test ${kind}` });
    });
  }
  get isOpen() { return this.dialog.open; }
  setHost(host: boolean) {
    this.trigger.hidden = !host;
    if (!host) {
      this.connectedPlatforms.clear(); this.voteOpen = false;
      this.dialog.querySelector<HTMLElement>("[data-stream-vote]")!.hidden = true;
      this.trigger.querySelector("span")!.textContent = tr("Studio streamer");
      this.updateVoteButton();
      if (this.dialog.open) this.dialog.close();
    }
  }
  onMsg(message: S2C) {
    if (message.t === "start" || message.t === "end" || message.t === "left") {
      this.playing = message.t === "start"; this.updateVoteButton();
    }
    if (message.t === "streamStatus") {
      if (message.state === "connected") this.connectedPlatforms.add(message.platform); else this.connectedPlatforms.delete(message.platform);
      this.trigger.querySelector("span")!.textContent = this.connectedPlatforms.size ? tr("LIVE · Studio streamer") : tr("Studio streamer");
      const target = this.dialog.querySelector(`[data-stream-state="${message.platform}"]`);
      const labels = { connecting: "Đang kết nối…", connected: "Đã kết nối", disconnected: "Chưa kết nối", error: "Không kết nối được" };
      if (target) target.textContent = tr(message.message ?? labels[message.state]);
      this.updateVoteButton();
    } else if (message.t === "streamVote") {
      const target = this.dialog.querySelector<HTMLElement>("[data-stream-vote]")!;
      this.voteOpen = message.vote !== null;
      target.hidden = !message.vote;
      target.textContent = message.vote
        ? message.vote.options.map((id, i) => `!vote ${i + 1} · ${EVENTS[id].name} (${message.vote?.counts[i]})`).join("  |  ")
        : "";
      this.updateVoteButton();
    } else if (message.t === "chaosQueue") {
      this.dialog.querySelector("[data-stream-queue]")!.textContent = tr(`Hàng đợi: ${message.items.length} · Chờ: ${message.cooldownLeftSec}s`);
    } else if (message.t === "error" && message.code.startsWith("STREAM_")) {
      this.dialog.querySelector("[data-stream-error]")!.textContent = tr(message.msg);
    }
  }
  private updateVoteButton() {
    this.dialog.querySelector<HTMLButtonElement>("[data-stream-open-vote]")!.disabled = !this.playing || !this.connectedPlatforms.size || this.voteOpen;
  }
}
