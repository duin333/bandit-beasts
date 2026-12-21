// Game-grade UI motion helpers (combat impact pop, skill ready flash, live 3D keycap press).
// Respects prefers-reduced-motion and body.reduce-motion automatically via CSS.

let liveKeycapsInstalled = false;

function replayClass(el: HTMLElement | null | undefined, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Trigger combat score/coin increment punch animation on an element. */
export function triggerImpactPop(el: HTMLElement | null | undefined) {
  replayClass(el, "bb-impact-pop");
}

/** Trigger radial ring flash when beast skill finishes cooldown. */
export function triggerSkillReady(el: HTMLElement | null | undefined) {
  replayClass(el, "bb-skill-ready");
}

/** Trigger icon stamp-down (e.g. crown / lead change). */
export function triggerIconStamp(el: HTMLElement | null | undefined) {
  replayClass(el, "bb-ic--stamp");
}

/** Bind global keydown/keyup so visible .bb-key[data-bb-key] keycaps depress mechanically in real time. */
export function installLiveKeycaps() {
  if (liveKeycapsInstalled || typeof window === "undefined") return;
  liveKeycapsInstalled = true;
  const setPressed = (code: string, on: boolean) => {
    const nodes = document.querySelectorAll<HTMLElement>(`.bb-key[data-bb-key="${code}"]`);
    for (const el of nodes) el.classList.toggle("is-pressed", on);
  };
  addEventListener("keydown", (e) => { if (!e.repeat) setPressed(e.code, true); });
  addEventListener("keyup", (e) => setPressed(e.code, false));
  addEventListener("mousedown", (e) => setPressed(`Mouse${e.button}`, true));
  addEventListener("mouseup", (e) => setPressed(`Mouse${e.button}`, false));
  addEventListener("blur", () => {
    document.querySelectorAll<HTMLElement>(".bb-key.is-pressed").forEach((el) => el.classList.remove("is-pressed"));
  });
}
