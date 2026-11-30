import type {
  FontFamilyId,
  LanguageSetting,
  ReaderSettings,
  ResolvedLanguage,
  RestoreMode,
  ThemeId,
} from '../types';
import { MAX_WPM, MIN_WPM } from '../engine/timing';
import { translate } from '../i18n';
import { parseBackupJson } from '../storage/backup';
import type { PwaUpdateOutcome } from '../pwa/updater';
import { showChoiceModal } from './confirmModal';

export interface SettingsModalCallbacks {
  readonly onUpdateSettings: (next: ReaderSettings) => void;
  readonly onDownloadBackup: () => void;
  readonly onRestoreBackup: (jsonText: string, mode: RestoreMode) => Promise<number>;
  readonly onCheckPwaUpdate: () => Promise<PwaUpdateOutcome>;
}

export function openSettingsModal(
  initialSettings: ReaderSettings,
  lang: ResolvedLanguage,
  callbacks: SettingsModalCallbacks,
): void {
  const existing = document.getElementById('settings-modal-backdrop');
  existing?.remove();

  let state: ReaderSettings = { ...initialSettings };

  const backdrop = document.createElement('div');
  backdrop.id = 'settings-modal-backdrop';
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const card = document.createElement('div');
  card.className = 'modal-card modal-card-wide';

  const closeModal = (): void => {
    document.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      closeModal();
    }
  };

  const update = (patch: Partial<ReaderSettings>): void => {
    state = { ...state, ...patch };
    callbacks.onUpdateSettings(state);
  };

  card.innerHTML = `
    <div class="modal-header">
      <h2 class="modal-title">${translate(lang, 'settingsTitle')}</h2>
      <button id="btn-settings-close" type="button" class="icon-btn" title="${translate(lang, 'close')}">✕</button>
    </div>

    <div class="settings-scroll">
      <section class="settings-section">
        <h3 class="settings-section-title">${translate(lang, 'sectionReading')}</h3>

        <div class="setting-block">
          <label class="setting-label" for="setting-wpm-slider">${translate(lang, 'speedLabel')}</label>
          <div class="slider-with-number">
            <input id="setting-wpm-slider" type="range" min="${MIN_WPM}" max="${MAX_WPM}" value="${state.wpm}" />
            <input id="setting-wpm-number" type="number" class="number-input" min="${MIN_WPM}" max="${MAX_WPM}" value="${state.wpm}" />
          </div>
        </div>

        <div class="setting-block">
          <label class="setting-label" for="setting-word-length-slider">${translate(lang, 'wordLengthWeightLabel')}</label>
          <input id="setting-word-length-slider" class="full-slider" type="range" min="0" max="100" value="${state.wordLengthWeight}" />
          <div id="setting-word-length-value" class="slider-value-under">${state.wordLengthWeight} %</div>
          <p class="setting-hint">${translate(lang, 'wordLengthWeightHint')}</p>
        </div>

        <label class="toggle-row">
          <input id="setting-orp" type="checkbox" ${state.orpEnabled ? 'checked' : ''} />
          <span>${translate(lang, 'orpLabel')}</span>
        </label>

        <label class="toggle-row">
          <input id="setting-punctuation" type="checkbox" ${state.punctuationPauses ? 'checked' : ''} />
          <span>${translate(lang, 'punctuationLabel')}</span>
        </label>

        <label class="toggle-row">
          <input id="setting-rampup" type="checkbox" ${state.rampUpEnabled ? 'checked' : ''} />
          <span>${translate(lang, 'rampUpLabel')}</span>
        </label>

        <div class="setting-row-inline">
          <label class="setting-label" for="setting-backstep">${translate(lang, 'resumeBackstepLabel')}</label>
          <select id="setting-backstep" class="select-input">
            <option value="0" ${state.resumeBackstep === 0 ? 'selected' : ''}>0</option>
            <option value="1" ${state.resumeBackstep === 1 ? 'selected' : ''}>1</option>
            <option value="2" ${state.resumeBackstep === 2 ? 'selected' : ''}>2</option>
            <option value="3" ${state.resumeBackstep === 3 ? 'selected' : ''}>3</option>
          </select>
        </div>

        <label class="toggle-row">
          <input id="setting-context" type="checkbox" ${state.showContextOnPause ? 'checked' : ''} />
          <span>${translate(lang, 'contextOnPauseLabel')}</span>
        </label>

        <label class="toggle-row">
          <input id="setting-wakelock" type="checkbox" ${state.keepScreenAwake ? 'checked' : ''} />
          <span>${translate(lang, 'wakeLockLabel')}</span>
        </label>
      </section>

      <section class="settings-section">
        <h3 class="settings-section-title">${translate(lang, 'sectionDisplay')}</h3>

        <div class="setting-block">
          <label class="setting-label" for="setting-font-size">${translate(lang, 'fontSizeLabel')}</label>
          <input id="setting-font-size" class="full-slider" type="range" min="24" max="140" value="${state.fontSizePx}" />
          <div id="setting-font-size-value" class="slider-value-under">${state.fontSizePx} px</div>
        </div>

        <div class="setting-row-inline">
          <label class="setting-label" for="setting-theme">${translate(lang, 'themeLabel')}</label>
          <select id="setting-theme" class="select-input">
            <option value="dark" ${state.theme === 'dark' ? 'selected' : ''}>${translate(lang, 'themeDark')}</option>
            <option value="amoled" ${state.theme === 'amoled' ? 'selected' : ''}>${translate(lang, 'themeAmoled')}</option>
            <option value="light" ${state.theme === 'light' ? 'selected' : ''}>${translate(lang, 'themeLight')}</option>
            <option value="sepia" ${state.theme === 'sepia' ? 'selected' : ''}>${translate(lang, 'themeSepia')}</option>
          </select>
        </div>

        <div class="setting-row-inline">
          <label class="setting-label" for="setting-font-family">${translate(lang, 'fontFamilyLabel')}</label>
          <select id="setting-font-family" class="select-input">
            <option value="sans" ${state.fontFamily === 'sans' ? 'selected' : ''}>${translate(lang, 'fontSans')}</option>
            <option value="serif" ${state.fontFamily === 'serif' ? 'selected' : ''}>${translate(lang, 'fontSerif')}</option>
            <option value="mono" ${state.fontFamily === 'mono' ? 'selected' : ''}>${translate(lang, 'fontMono')}</option>
            <option value="dyslexic" ${state.fontFamily === 'dyslexic' ? 'selected' : ''}>${translate(lang, 'fontDyslexic')}</option>
          </select>
        </div>

        <div class="setting-row-inline">
          <label class="setting-label" for="setting-language">${translate(lang, 'languageLabel')}</label>
          <select id="setting-language" class="select-input">
            <option value="auto" ${state.language === 'auto' ? 'selected' : ''}>${translate(lang, 'langAuto')}</option>
            <option value="en" ${state.language === 'en' ? 'selected' : ''}>${translate(lang, 'langEn')}</option>
            <option value="de" ${state.language === 'de' ? 'selected' : ''}>${translate(lang, 'langDe')}</option>
          </select>
        </div>
      </section>

      <details id="settings-advanced" class="settings-section settings-advanced">
        <summary class="settings-section-title settings-advanced-summary">${translate(lang, 'sectionAdvanced')}</summary>
        <div class="settings-advanced-body">
          <label class="toggle-row">
            <input id="setting-show-manual-wpm" type="checkbox" ${state.showManualWpm ? 'checked' : ''} />
            <span>${translate(lang, 'showManualWpmLabel')}</span>
          </label>

          <div class="setting-block">
            <label class="setting-label" for="setting-manual-wpm-window">${translate(lang, 'manualWpmWindowLabel')}</label>
            <input id="setting-manual-wpm-window" class="full-slider" type="range" min="5" max="300" step="5" value="${state.manualWpmWindowSec}" />
            <div id="setting-manual-wpm-window-value" class="slider-value-under">${state.manualWpmWindowSec} s</div>
            <p class="setting-hint">${translate(lang, 'manualWpmWindowHint')}</p>
          </div>
        </div>
      </details>

      <section class="settings-section">
        <h3 class="settings-section-title">${translate(lang, 'sectionBackup')}</h3>
        <div class="backup-actions">
          <button id="btn-download-backup" type="button" class="btn btn-secondary" title="${translate(lang, 'downloadBackup')}">⬇ ${translate(lang, 'downloadBackup')}</button>
          <label class="btn btn-secondary file-btn" title="${translate(lang, 'restoreBackup')}">
            ⬆ ${translate(lang, 'restoreBackup')}
            <input id="input-restore-backup" type="file" accept=".json,application/json" class="sr-only" />
          </label>
        </div>
        <p id="backup-status" class="setting-hint hidden"></p>
      </section>

      <section class="settings-section">
        <h3 class="settings-section-title">${translate(lang, 'sectionApp')}</h3>
        <div class="backup-actions">
          <button id="btn-check-update" type="button" class="btn btn-secondary" title="${translate(lang, 'checkForUpdateTooltip')}">↻ ${translate(lang, 'checkForUpdate')}</button>
        </div>
        <p id="pwa-update-status" class="setting-hint hidden"></p>
      </section>
    </div>
  `;

  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  const q = <T extends HTMLElement>(sel: string): T => {
    const el = card.querySelector<T>(sel);
    if (!el) {
      throw new Error(`Missing settings element: ${sel}`);
    }
    return el;
  };

  q('#btn-settings-close').addEventListener('click', closeModal);

  const wpmSlider = q<HTMLInputElement>('#setting-wpm-slider');
  const wpmNumber = q<HTMLInputElement>('#setting-wpm-number');
  wpmSlider.addEventListener('input', () => {
    const val = Number(wpmSlider.value);
    wpmNumber.value = String(val);
    update({ wpm: val });
  });
  wpmNumber.addEventListener('change', () => {
    const clamped = Math.max(MIN_WPM, Math.min(MAX_WPM, Math.round(Number(wpmNumber.value) || 1)));
    wpmSlider.value = String(clamped);
    wpmNumber.value = String(clamped);
    update({ wpm: clamped });
  });

  const wlSlider = q<HTMLInputElement>('#setting-word-length-slider');
  const wlValue = q('#setting-word-length-value');
  wlSlider.addEventListener('input', () => {
    const val = Number(wlSlider.value);
    wlValue.textContent = `${val} %`;
    update({ wordLengthWeight: val });
  });

  const fsSlider = q<HTMLInputElement>('#setting-font-size');
  const fsValue = q('#setting-font-size-value');
  fsSlider.addEventListener('input', () => {
    const val = Number(fsSlider.value);
    fsValue.textContent = `${val} px`;
    update({ fontSizePx: val });
  });

  q<HTMLInputElement>('#setting-orp').addEventListener('change', (e) => {
    update({ orpEnabled: (e.target as HTMLInputElement).checked });
  });
  q<HTMLInputElement>('#setting-punctuation').addEventListener('change', (e) => {
    update({ punctuationPauses: (e.target as HTMLInputElement).checked });
  });
  q<HTMLInputElement>('#setting-rampup').addEventListener('change', (e) => {
    update({ rampUpEnabled: (e.target as HTMLInputElement).checked });
  });
  q<HTMLSelectElement>('#setting-backstep').addEventListener('change', (e) => {
    update({ resumeBackstep: Number((e.target as HTMLSelectElement).value) });
  });
  q<HTMLInputElement>('#setting-context').addEventListener('change', (e) => {
    update({ showContextOnPause: (e.target as HTMLInputElement).checked });
  });
  q<HTMLInputElement>('#setting-wakelock').addEventListener('change', (e) => {
    update({ keepScreenAwake: (e.target as HTMLInputElement).checked });
  });
  q<HTMLSelectElement>('#setting-theme').addEventListener('change', (e) => {
    update({ theme: (e.target as HTMLSelectElement).value as ThemeId });
  });
  q<HTMLSelectElement>('#setting-font-family').addEventListener('change', (e) => {
    update({ fontFamily: (e.target as HTMLSelectElement).value as FontFamilyId });
  });
  q<HTMLSelectElement>('#setting-language').addEventListener('change', (e) => {
    update({ language: (e.target as HTMLSelectElement).value as LanguageSetting });
    closeModal();
  });

  q<HTMLInputElement>('#setting-show-manual-wpm').addEventListener('change', (e) => {
    update({ showManualWpm: (e.target as HTMLInputElement).checked });
  });

  const mwSlider = q<HTMLInputElement>('#setting-manual-wpm-window');
  const mwValue = q('#setting-manual-wpm-window-value');
  mwSlider.addEventListener('input', () => {
    const val = Number(mwSlider.value);
    mwValue.textContent = `${val} s`;
    update({ manualWpmWindowSec: val });
  });

  q('#btn-download-backup').addEventListener('click', () => {
    callbacks.onDownloadBackup();
  });

  const statusEl = q('#backup-status');
  const restoreInput = q<HTMLInputElement>('#input-restore-backup');
  restoreInput.addEventListener('change', async () => {
    const file = restoreInput.files?.[0];
    if (!file) {
      return;
    }
    try {
      const jsonText = await file.text();
      const parsed = parseBackupJson(jsonText);
      const choice = await showChoiceModal({
        title: translate(lang, 'restoreTitle'),
        body: translate(lang, 'restoreBody', { count: parsed.books.length }),
        actions: [
          { id: 'cancel', label: translate(lang, 'cancel'), variant: 'secondary' },
          { id: 'merge', label: translate(lang, 'restoreMerge'), variant: 'primary' },
          { id: 'replace', label: translate(lang, 'restoreReplace'), variant: 'danger' },
        ],
      });
      if (choice === 'merge' || choice === 'replace') {
        const count = await callbacks.onRestoreBackup(jsonText, choice);
        statusEl.textContent = translate(lang, 'restoreSuccess', { count });
        statusEl.className = 'setting-hint';
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      statusEl.textContent = translate(lang, 'restoreError', { reason });
      statusEl.className = 'form-error';
    } finally {
      restoreInput.value = '';
    }
  });

  const updateBtn = q<HTMLButtonElement>('#btn-check-update');
  const updateStatusEl = q('#pwa-update-status');
  updateBtn.addEventListener('click', async () => {
    updateBtn.disabled = true;
    updateStatusEl.textContent = translate(lang, 'updateChecking');
    updateStatusEl.className = 'setting-hint';

    const outcome = await callbacks.onCheckPwaUpdate();
    switch (outcome.status) {
      case 'updated':
        updateStatusEl.textContent = translate(lang, 'updateApplying');
        updateStatusEl.className = 'setting-hint';
        return;
      case 'up-to-date':
        updateStatusEl.textContent = translate(lang, 'updateUpToDate');
        updateStatusEl.className = 'setting-hint';
        break;
      case 'offline':
        updateStatusEl.textContent = translate(lang, 'updateOffline');
        updateStatusEl.className = 'form-error';
        break;
      case 'unsupported':
        updateStatusEl.textContent = translate(lang, 'updateUnsupported');
        updateStatusEl.className = 'setting-hint';
        break;
      case 'error':
        updateStatusEl.textContent = translate(lang, 'updateError', { reason: outcome.reason });
        updateStatusEl.className = 'form-error';
        break;
    }
    updateBtn.disabled = false;
  });

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeModal();
    }
  });
  document.addEventListener('keydown', onKeyDown);
}
