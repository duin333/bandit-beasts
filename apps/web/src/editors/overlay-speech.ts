import { tr } from "../i18n/i18n";
import { DEFAULT_STREAMER_POLICY, sanitizeStreamText, type StreamerPolicy } from "@bb/shared";

/** Bounded speech backlog; reconnects and duplicate donated/streamAlert packets never repeat speech. */
export class OverlaySpeech {
  private policy: StreamerPolicy = { ...DEFAULT_STREAMER_POLICY, disabledEvents: [] };
  private localOn = true;
  private active = false;
  private generation = 0;
  private queue: string[] = [];
  private seen = new Set<string>();
  private supported = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  constructor(private button: HTMLButtonElement) {
    try { this.localOn = localStorage.getItem("bb.overlay.tts") !== "off"; } catch { /* storage may be disabled in OBS */ }
    button.onclick = () => {
      this.localOn = !this.localOn;
      try { localStorage.setItem("bb.overlay.tts", this.localOn ? "on" : "off"); } catch { /* optional preference */ }
      if (!this.localOn) this.stop(); else this.next();
      this.render();
    };
    this.render();
  }
  setPolicy(policy: StreamerPolicy) {
    this.policy = { ...policy, disabledEvents: [...policy.disabledEvents] };
    if (!policy.ttsEnabled) this.stop();
    this.render();
  }
  enqueue(id: string, raw: string, valueUsdEst: number) {
    if (this.seen.has(id)) return;
    this.seen.add(id); if (this.seen.size > 8192) this.seen.delete(this.seen.values().next().value!);
    const text = sanitizeStreamText(raw);
    if (!text || !this.supported || !this.localOn || !this.policy.ttsEnabled || valueUsdEst < this.policy.minAlertUsd) return;
    if (this.queue.length >= 4) this.queue.shift();
    this.queue.push(text); this.next();
  }
  private next() {
    if (this.active || !this.queue.length || !this.localOn || !this.policy.ttsEnabled || !this.supported) return;
    this.active = true;
    const generation = ++this.generation;
    try {
      const utterance = new SpeechSynthesisUtterance(this.queue.shift()!);
      utterance.lang = "vi-VN"; utterance.rate = 1.05;
      const voice = speechSynthesis.getVoices().find(v => v.lang.startsWith("vi"));
      if (voice) utterance.voice = voice;
      utterance.onend = () => { if (generation !== this.generation) return; this.active = false; this.next(); };
      utterance.onerror = event => {
        if (generation !== this.generation) return;
        this.active = false;
        if (event.error === "not-allowed") { this.localOn = false; this.render(); }
        else this.next();
      };
      speechSynthesis.speak(utterance);
    } catch { this.active = false; this.queue = []; }
  }
  private stop() {
    ++this.generation;
    this.queue = []; this.active = false;
    if (this.supported) speechSynthesis.cancel();
  }
  private render() {
    this.button.disabled = !this.supported || !this.policy.ttsEnabled;
    this.button.setAttribute("aria-pressed", String(this.localOn && this.policy.ttsEnabled && this.supported));
    this.button.textContent = !this.supported ? "Trình duyệt không hỗ trợ giọng đọc" : !this.policy.ttsEnabled ? "Chủ phòng đã tắt giọng đọc" : this.localOn ? tr("Tắt giọng đọc") : "Bật giọng đọc";
  }
}
