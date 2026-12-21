import { TITLES } from '@bb/shared';
import { isTitleUnlocked } from '../../state/progression';
import { tr } from '../../i18n/i18n';
import { esc } from '../dom';
import { icon } from '../icons';

const key = 'bb.profile.pins.v1';

export function renderProfilePins(host: HTMLElement) {
  let saved: unknown;
  try { saved = JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { saved = []; }
  const available = TITLES.filter(title => isTitleUnlocked(title.id));
  const pins = Array.isArray(saved)
    ? [...new Set(saved.filter((id): id is string => typeof id === 'string' && available.some(title => title.id === id)))].slice(0, 3)
    : [];
  const remaining = available.filter(title => !pins.includes(title.id));

  host.innerHTML = `
    <div class="prof-sec-head">
      <h4>${icon('trophy', 15)} ${tr('Kệ trưng bày')} <small>${pins.length}/3</small></h4>
      ${remaining.length && pins.length < 3 ? `<span class="small">${tr('Bấm ô trống để ghim danh hiệu')}</span>` : ''}
    </div>
    <div class="prof-showcase-grid">${[0, 1, 2].map(index => {
      const title = available.find(t => t.id === pins[index]);
      if (title) {
        return `<button type="button" class="prof-slot is-filled" data-pin-remove="${index}" style="--tc:${title.color}" title="${esc(tr(title.cond))} — ${tr('Bấm để gỡ')}">
          <span class="prof-slot-ic">${icon('star', 18)}</span>
          <b>${esc(tr(title.name))}</b>
          <small>${tr('Đã ghim · Bấm gỡ')}</small>
        </button>`;
      }
      const next = remaining[0];
      return `<button type="button" class="prof-slot is-empty" data-pin-slot="${index}" ${next ? '' : 'disabled'}>
        <span class="prof-slot-ic">${icon('plus', 18)}</span>
        <b>${next ? tr('Ghim danh hiệu') : tr('Ô trống')}</b>
        <small>${next ? esc(tr(next.name)) : tr('Mở thêm danh hiệu')}</small>
      </button>`;
    }).join('')}</div>`;

  const save = (next: string[]) => {
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    renderProfilePins(host);
  };
  host.querySelectorAll<HTMLButtonElement>('[data-pin-remove]').forEach(button => {
    button.onclick = () => save(pins.filter((_, index) => index !== Number(button.dataset.pinRemove)));
  });
  host.querySelectorAll<HTMLButtonElement>('[data-pin-slot]').forEach(button => {
    button.onclick = () => {
      const next = remaining[0];
      if (next && pins.length < 3) save([...pins, next.id]);
    };
  });
}
