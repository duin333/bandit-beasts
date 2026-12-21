import { tr } from "../../i18n/i18n";
import { esc } from "../dom";
import { icon } from "../icons";

/** Game-Native Stepper (0 dropdown): ◀ [giá trị] ▶ */
export function stepperHtml(id: string, label: string, curLabel: string, extraClass = "") {
  return `<div class="gstep-row ${extraClass}">
    <span class="gstep-lbl">${esc(label)}</span>
    <div class="gstep" data-stepper="${id}">
      <button type="button" class="gstep-btn" data-dir="-1" aria-label="${tr("Trước")}">${icon("arrow-left", 16)}</button>
      <span class="gstep-val">${esc(curLabel)}</span>
      <button type="button" class="gstep-btn" data-dir="1" aria-label="${tr("Sau")}">${icon("arrow-right", 16)}</button>
    </div>
  </div>`;
}

export function wireStepper<T>(root: ParentNode, id: string, opts: readonly [T, string][], cur: T, onChange: (v: T) => void) {
  const el = root.querySelector<HTMLElement>(`[data-stepper="${id}"]`);
  if (!el) return;
  let current = cur;
  const valEl = el.querySelector<HTMLElement>(".gstep-val");
  el.querySelectorAll<HTMLButtonElement>("[data-dir]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const dir = Number(btn.dataset.dir);
      let idx = opts.findIndex(([v]) => v === current);
      if (idx < 0) idx = 0;
      const nextIdx = (idx + dir + opts.length) % opts.length;
      current = opts[nextIdx][0];
      if (valEl) valEl.textContent = opts[nextIdx][1];
      onChange(current);
    }),
  );
}
