import { tr } from '../../i18n/i18n';
import '../../styles/mode-wizard.css';
import { GAME_MODES, modeForTeamFormat, type GameModeId, type TeamFormat } from '@bb/shared';
import { $, draft, DURS, esc, saveDraft, uiHost } from '../dom';
import { modeMaps, modeFormats, modeNames as names, teamFormatLabel } from '../mode-options';
import { ensureName } from '../components/Modal';
import { stepperHtml, wireStepper } from '../components/Stepper';
import { go } from '../ui';

const rules: Record<GameModeId, string> = {
  last_stand: 'Sống sót và giành ba sao để thắng.',
  team_score: 'Đưa vật ghi điểm vào mục tiêu của đội.',
  heist_rush: 'Mang chiến lợi phẩm đến cổng thoát để ghi điểm.',
  chaos_lab: 'Sống sót qua các vòng với luật biến đổi.',
  classic: 'Bán kho báu tại két đội mình và cướp xu từ két đối thủ.',
};
let step = 1;
let roomVisibility: 'public' | 'private' = 'public';
let roomPassword = '';

export const getPlayStep = () => step;
export function resetPlayStep() { step = 1; }
export function prevPlayStep() { if (step > 1) { step--; renderPlayStep(); return true; } return false; }

export function renderPlayStep() {
  const body = $('stepBody'), next = $<HTMLButtonElement>('stepNext');
  const flow = body.closest<HTMLElement>('.flow');
  flow?.classList.add('bb-wiz-compact');
  body.classList.add('bb-mode-wizard');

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
  $('stepHint').hidden = true;
  $('stepDots').innerHTML = [1, 2].map(i => `<i class="${i === step ? 'on' : i < step ? 'done' : ''}"></i>`).join('');
  $('stepTitle').textContent = tr(step === 1 ? 'Chọn chế độ' : 'Tạo phòng');
  next.textContent = tr(step === 1 ? 'Tiếp tục' : 'Tạo phòng');
  next.disabled = step === 2 && !maps.length;

  if (step === 1) {
    body.innerHTML = `<div class="bb-mode-cards">${(Object.keys(GAME_MODES) as GameModeId[]).map(mode => `
      <button type="button" class="bb-mode-card ${mode === draft.gameMode ? 'sel' : ''}" data-game-mode="${mode}" aria-pressed="${mode === draft.gameMode}" aria-label="${esc(tr(names[mode]))}" title="${esc(`${tr(names[mode])} — ${tr(rules[mode])}`)}">
        <img src="/assets/mode-thumbs/${mode}.jpg" alt="${esc(tr(names[mode]))}" draggable="false">
      </button>`).join('')}</div>`;
    body.querySelectorAll<HTMLImageElement>('img').forEach(img => { img.onerror = () => { img.onerror = null; img.src = '/icon.svg'; }; });
    body.querySelectorAll<HTMLButtonElement>('[data-game-mode]').forEach(b => {
      b.onclick = () => {
        const mode = b.dataset.gameMode as GameModeId;
        if (mode !== draft.gameMode) {
          draft.gameMode = mode;
          draft.teamFormat = GAME_MODES[mode].defaultFormat;
          draft.mapPool = modeMaps(mode);
        }
        saveDraft();
        renderPlayStep();
      };
    });
    return;
  }

  const formats = modeFormats(draft.gameMode);
  if (!formats.includes(draft.teamFormat)) {
    draft.teamFormat = GAME_MODES[draft.gameMode].defaultFormat;
    saveDraft();
  }
  const durOpts: [number, string][] = DURS.map(([sec, lbl]) => [sec, tr(lbl)]);
  const durLbl = durOpts.find(([v]) => v === draft.durationSec)?.[1] ?? tr('10 phút');

  body.innerHTML = `<div class="bb-room-setup">
    <div class="bb-setup-row">
      <label class="bb-setup-lbl">${tr('Đội hình')}</label>
      <div class="bb-format-row" role="group" aria-label="${tr('Đội hình')}">
        ${formats.map(f => `<button type="button" data-format="${f}" aria-pressed="${f === draft.teamFormat}" class="${f === draft.teamFormat ? 'primary' : ''}">${esc(tr(teamFormatLabel(f)))}</button>`).join('')}
      </div>
    </div>
    <div class="bb-setup-row">
      <label class="bb-setup-lbl" for="wizRoomName">${tr('Tên phòng')}</label>
      <input id="wizRoomName" type="text" maxlength="28" value="${esc(draft.roomName)}" placeholder="${esc(tr(names[draft.gameMode]))}" />
    </div>
    <div class="bb-setup-row">
      <label class="bb-setup-lbl">${tr('Chế độ phòng')}</label>
      <div class="seg bb-vis-seg" role="group">
        <button type="button" data-vis="public" class="${roomVisibility === 'public' ? 'on' : ''}">${tr('Công khai')}</button>
        <button type="button" data-vis="private" class="${roomVisibility === 'private' ? 'on' : ''}">${tr('Riêng tư')}</button>
      </div>
    </div>
    ${roomVisibility === 'private' ? `<div class="bb-setup-row">
      <label class="bb-setup-lbl" for="wizRoomPw">${tr('Mật khẩu')}</label>
      <input id="wizRoomPw" type="password" maxlength="20" value="${esc(roomPassword)}" placeholder="${esc(tr('Mật khẩu (4–20 ký tự)'))}" />
    </div>` : ''}
    ${draft.gameMode === 'classic' ? stepperHtml('wizDur', tr('Thời lượng'), durLbl) : ''}
    <div class="bb-setup-row bb-setup-checks">
      <label class="chk"><input type="checkbox" data-opt="bots" ${draft.bots ? 'checked' : ''} /><span>${tr('Thêm Bot lấp chỗ trống')}</span></label>
      <label class="chk"><input type="checkbox" data-opt="night" ${draft.night ? 'checked' : ''} /><span>${tr('Ban đêm')}</span></label>
    </div>
  </div>`;

  wireStepper(body, 'wizDur', durOpts, draft.durationSec, (v) => {
    draft.durationSec = v;
    saveDraft();
    renderPlayStep();
  });
  body.querySelectorAll<HTMLButtonElement>('[data-format]').forEach(b => {
    b.onclick = () => { draft.teamFormat = b.dataset.format as TeamFormat; saveDraft(); renderPlayStep(); };
  });
  body.querySelector<HTMLInputElement>('#wizRoomName')?.addEventListener('input', e => {
    draft.roomName = (e.target as HTMLInputElement).value; saveDraft();
  });
  body.querySelector<HTMLInputElement>('#wizRoomPw')?.addEventListener('input', e => {
    roomPassword = (e.target as HTMLInputElement).value;
  });
  body.querySelectorAll<HTMLButtonElement>('[data-vis]').forEach(b => {
    b.onclick = () => { roomVisibility = b.dataset.vis as 'public' | 'private'; renderPlayStep(); };
  });
  body.querySelectorAll<HTMLInputElement>('[data-opt]').forEach(inp => {
    inp.onchange = () => {
      if (inp.dataset.opt === 'bots') draft.bots = inp.checked;
      else if (inp.dataset.opt === 'night') draft.night = inp.checked;
      saveDraft();
    };
  });
  actions.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick = () => { resetPlayStep(); go('title'); };
  actions.querySelector<HTMLButtonElement>('[data-find]')!.onclick = () => { void startQuick('quick'); };
}

export async function nextPlayStep() {
  if (step === 1) { draft.mapPool = modeMaps(draft.gameMode); saveDraft(); step = 2; renderPlayStep(); return; }
  const maps = modeMaps(draft.gameMode);
  if (!maps.length) return;
  if (roomVisibility === 'private' && (roomPassword.trim().length < 4 || roomPassword.trim().length > 20)) {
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
      visibility: roomVisibility,
      password: roomVisibility === 'private' ? roomPassword.trim() : undefined,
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
