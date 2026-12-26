import { tr } from '../../i18n/i18n';
import '../../styles/mode-wizard.css';
import { GAME_MODES, modeForTeamFormat, type GameModeId } from '@bb/shared';
import { $, draft, esc, saveDraft, uiHost } from '../dom';
import { modeMaps, modeFormats, modeNames as names, shortFormat } from '../mode-options';
import { ensureName } from '../components/Modal';
import { matchTime, renderRoomSetup } from '../components/RoomSetup';
import { icon } from '../icons';
import { go } from '../ui';

const rules: Record<GameModeId, string> = {
  last_stand: 'Sống sót và giành ba sao để thắng.',
  team_score: 'Đưa vật ghi điểm vào mục tiêu của đội.',
  heist_rush: 'Mang chiến lợi phẩm đến cổng thoát để ghi điểm.',
  chaos_lab: 'Sống sót qua các vòng với luật biến đổi.',
  classic: 'Bán kho báu tại két đội mình và cướp xu từ két đối thủ.',
};
let step = 1;
const privacy: Pick<typeof draft, 'visibility' | 'password'> = { visibility: 'public', password: '' };

export const getPlayStep = () => step;
export function resetPlayStep() { step = 1; }
export function prevPlayStep() { if (step > 1) { step--; renderPlayStep(); return true; } return false; }

export function renderPlayStep() {
  const body = $('stepBody'), next = $<HTMLButtonElement>('stepNext');
  const flow = body.closest<HTMLElement>('.flow');
  flow?.classList.toggle('mode-picker', step === 1);

  let actions = next.parentElement!.querySelector<HTMLElement>('.bb-wizard-actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.className = 'bb-wizard-actions';
    next.before(actions);
  }

  const maps = modeMaps(draft.gameMode);
  if (!draft.mapPool.length && maps.length) { draft.mapPool = [...maps]; saveDraft(); }

  actions.hidden = step === 1;
  actions.innerHTML = step === 2
    ? `<button type="button" data-cancel>${tr('Hủy')}</button><button type="button" data-find ${maps.length ? '' : 'disabled'}>${tr('Tìm phòng')}</button>`
    : '';
  const mode = draft.gameMode;
  const modes = Object.keys(GAME_MODES) as GameModeId[];
  const formats = (id: GameModeId) => modeFormats(id).map(shortFormat).join(' · ');
  $('stepDots').innerHTML = `<span class="${step === 1 ? 'active' : ''}">1 · ${tr('Chọn chế độ')}</span><i></i><span class="${step === 2 ? 'active' : ''}">2 · ${tr('Tạo phòng')}</span>`;
  $('stepTitle').textContent = step === 1 ? `${modes.length} ${tr('chế độ chơi')}` : tr(names[mode]);
  next.innerHTML = step === 1 ? tr('Tiếp tục') + icon('arrow-right', 16) : icon('home',16) + tr('Tạo phòng ngay');
  next.disabled = step === 2 && !maps.length;

  if (step === 1) {
    const meta = GAME_MODES[mode];
    const tag = { classic: 'Kho báu', last_stand: 'Sinh tồn', team_score: 'Đấu đội', heist_rush: 'Cướp kho báu', chaos_lab: 'Hỗn loạn' };
    const goal = 'target' in meta && meta.target ? `${meta.target} ${tr(mode === 'last_stand' ? 'sao' : 'điểm')}` : '';
    const image = (id: GameModeId) => `<img src="/assets/mode-thumbs/${id}.jpg" alt="" draggable="false">`;
    $('stepHint').textContent = tr('Bước 2 · Chọn đội hình và tạo phòng');
    body.innerHTML = `<article class="mode-hero">
      <div class="mode-art">${image(mode)}
        <span>${icon('check',14)}${tr('Đang chọn')}</span>
        <span>${shortFormat(draft.teamFormat)}</span>
      </div>
      <div class="mode-info">
        <h3>${tr(names[mode])}<small>${tr(tag[mode])}</small></h3>
        <p>${tr(rules[mode])}</p>
        <div class="mode-facts">
          <span>${icon('users',13)}${formats(mode)}</span>
          <span>${icon('clock',13)}${matchTime(mode, draft.durationSec)}</span>
          ${goal ? `<span>${icon('trophy',13)}${goal}</span>` : ''}
        </div>
      </div>
    </article>
    <div class="bb-mode-cards">${modes.map(id => `
      <button type="button" class="bb-mode-card ${id === mode ? 'sel' : ''}" data-game-mode="${id}" aria-pressed="${id === mode}" title="${esc(tr(rules[id]))}">
        ${image(id)}<span><b>${esc(tr(names[id]))}</b> <em>${formats(id)}</em><small>${tr(rules[id])}</small></span>
        ${mode === id ? icon('check', 16) : ''}
      </button>`).join('')}</div>`;
    body.querySelectorAll<HTMLButtonElement>('[data-game-mode]').forEach(b => {
      b.onclick = () => {
        const selected = b.dataset.gameMode as GameModeId;
        if (selected === draft.gameMode) return;
        draft.gameMode = selected;
        draft.teamFormat = GAME_MODES[selected].defaultFormat;
        draft.mapPool = modeMaps(selected);
        saveDraft();
        renderPlayStep();
        body.querySelector<HTMLButtonElement>('.sel')?.focus({ preventScroll: true });
      };
    });
    return;
  }

  renderRoomSetup(body, $('stepHint'), privacy, true);
  actions.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = () => { resetPlayStep(); go('title'); };
  actions.querySelector<HTMLButtonElement>('[data-find]')!.onclick = () => { void startQuick('quick'); };
}

export async function nextPlayStep() {
  if (step === 1) { draft.mapPool = modeMaps(draft.gameMode); saveDraft(); step = 2; renderPlayStep(); return; }
  const maps = modeMaps(draft.gameMode);
  if (!maps.length) return;
  if (privacy.visibility === 'private' && (privacy.password.trim().length < 4 || privacy.password.trim().length > 20)) {
    uiHost().toast(tr('Mật khẩu (4–20 ký tự)'), 'warn');
    return;
  }
  draft.mapPool = [...maps];
  const name = await ensureName('Vào phòng chờ'); if (!name) return;
  const host = uiHost(); host.setSpectator(false); draft.mode = modeForTeamFormat(draft.teamFormat); saveDraft();
  host.send({
    t: 'create',
    name,
    animal: draft.animal,
    mode: draft.mode,
    bots: draft.bots,
    map: maps[0],
    gameMode: draft.gameMode,
    teamFormat: draft.teamFormat,
    mapPool: [...maps],
    room: {
      name: draft.roomName.trim() || undefined,
      visibility: privacy.visibility,
      password: privacy.visibility === 'private' ? privacy.password.trim() : undefined,
      night: draft.night,
      durationSec: draft.gameMode === 'classic' ? draft.durationSec : undefined,
    },
  });
}

export async function startQuick(kind: 'quick' | 'practice') {
  const maps = modeMaps(draft.gameMode);
  if (kind === 'quick' && !maps.length) { uiHost().toast(tr('Chưa có bản đồ cho chế độ này.'), 'warn'); return; }
  const name = await ensureName(kind === 'quick' ? 'Vào trận' : 'Vào tập'); if (!name) return;
  const host = uiHost(); host.setSpectator(false);
  host.send(kind === 'practice'
    ? { t: kind, name, animal: draft.animal }
    : { t: kind, name, animal: draft.animal, gameMode: draft.gameMode, teamFormat: draft.teamFormat, mapPool: [...maps] });
}
