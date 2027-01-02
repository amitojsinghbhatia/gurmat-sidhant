/**
 * Wave 9 Kirtan TrackList Controller:
 * - Expandable track rows (click summary or keyboard Enter/Space to toggle details drawer)
 * - Direct file download via fetch() -> Blob -> object URL (<a download>) so cross-origin
 *   CloudFront MP3s download directly instead of opening a browser audio tab
 * - Signed-in hydration for `Last listened` & `My annotations` columns + drawer controls
 *   with strict zero-Firebase anonymous browsing invariant (`isUserSignedIn()` checks
 *   `hasAuthHint()` before any Firebase SDK import)
 */

import {
  detectSearchScript,
  enforceSingleScriptValue,
  extractDevanagariIndex,
  extractGurmukhiIndex,
  extractRomanFirstLetters,
  hasDevanagari,
  hasFoldableDevanagari,
  hasFoldableGurmukhi,
  hasGurmukhi,
  matchesDevanagariQuery,
  matchesGurmukhiQuery,
  matchesRomanFirstLetters,
  type GurmukhiSearchIndex,
  type SearchScript,
} from './gurmukhiSearch';
import {
  getRecordingUserStates,
  isUserSignedIn,
  listBookmarks,
  markTrackListened,
  saveTrackAnnotation,
  unmarkTrackListened,
  USER_DATA_CHANGE_EVENT,
  type RecordingHistoryItem,
} from './userActions';

const rowGurmukhiCache = new WeakMap<HTMLElement, { key: string; index: GurmukhiSearchIndex }>();
const rowDevanagariCache = new WeakMap<HTMLElement, { key: string; index: GurmukhiSearchIndex }>();
const rowRomanInitialsCache = new WeakMap<HTMLElement, { key: string; initials: string }>();
const inputLastScriptMap = new WeakMap<HTMLInputElement, SearchScript | null>();

function getRowRomanFirstLetters(row: HTMLElement): string {
  const titleRoman = row.dataset.titleRoman || '';
  const cached = rowRomanInitialsCache.get(row);
  if (cached && cached.key === titleRoman) {
    return cached.initials;
  }
  const initials = extractRomanFirstLetters(titleRoman);
  rowRomanInitialsCache.set(row, { key: titleRoman, initials });
  return initials;
}

function getRowGurmukhiIndex(row: HTMLElement): GurmukhiSearchIndex {
  const titlePa = row.dataset.gurmukhiTitle || '';
  const note = row.dataset.savedAnnotation || '';
  const combined = note && hasGurmukhi(note) ? `${titlePa} ${note}` : titlePa;
  const cached = rowGurmukhiCache.get(row);
  if (cached && cached.key === combined) {
    return cached.index;
  }
  const index = extractGurmukhiIndex(combined);
  rowGurmukhiCache.set(row, { key: combined, index });
  return index;
}

function getRowDevanagariIndex(row: HTMLElement): GurmukhiSearchIndex {
  const titleHi = row.dataset.hindiTitle || '';
  const note = row.dataset.savedAnnotation || '';
  const combined = note && hasDevanagari(note) ? `${titleHi} ${note}` : titleHi;
  const cached = rowDevanagariCache.get(row);
  if (cached && cached.key === combined) {
    return cached.index;
  }
  const index = extractDevanagariIndex(combined);
  rowDevanagariCache.set(row, { key: combined, index });
  return index;
}

interface TrackListLabels {
  todayEn: string;
  todayNative: string;
  oneDayEn: string;
  oneDayNative: string;
  daysAgoEn: string;
  daysAgoNative: string;
  addNoteEn: string;
  addNoteNative: string;
  editNoteEn: string;
  editNoteNative: string;
  deleteNoteTitleEn: string;
  deleteNoteTitleNative: string;
  deleteNoteBodyEn: string;
  deleteNoteBodyNative: string;
  deleteNoteCtaEn: string;
  deleteNoteCtaNative: string;
  listenedEn: string;
  listenedNative: string;
  notListenedEn: string;
  notListenedNative: string;
  markListenedEn: string;
  markListenedNative: string;
  listenedTodayEn: string;
  listenedTodayNative: string;
  markConfirmTitleEn: string;
  markConfirmTitleNative: string;
  markConfirmBodyEn: string;
  markConfirmBodyNative: string;
  todayConfirmTitleEn: string;
  todayConfirmTitleNative: string;
  todayConfirmBodyEn: string;
  todayConfirmBodyNative: string;
  unmarkCtaEn: string;
  unmarkCtaNative: string;
  unmarkConfirmTitleEn: string;
  unmarkConfirmTitleNative: string;
  unmarkConfirmBodyEn: string;
  unmarkConfirmBodyNative: string;
  currentDateEn: string;
  currentDateNative: string;
}

function readWrapLabels(wrap: HTMLElement): TrackListLabels {
  const ds = wrap.dataset;
  return {
    todayEn: ds.todayEn || 'Today',
    todayNative: ds.todayNative || 'Today',
    oneDayEn: ds.oneDayEn || '1 day ago',
    oneDayNative: ds.oneDayNative || '1 day ago',
    daysAgoEn: ds.daysAgoEn || '{n} days ago',
    daysAgoNative: ds.daysAgoNative || '{n} days ago',
    addNoteEn: ds.addNoteEn || 'Add Note',
    addNoteNative: ds.addNoteNative || 'Add Note',
    editNoteEn: ds.editNoteEn || 'Edit Note',
    editNoteNative: ds.editNoteNative || 'Edit Note',
    deleteNoteTitleEn: ds.deleteNoteTitleEn || 'Delete personal note?',
    deleteNoteTitleNative: ds.deleteNoteTitleNative || 'Delete personal note?',
    deleteNoteBodyEn:
      ds.deleteNoteBodyEn || 'This will permanently delete your personal note for “{title}”.',
    deleteNoteBodyNative:
      ds.deleteNoteBodyNative || 'This will permanently delete your personal note for “{title}”.',
    deleteNoteCtaEn: ds.deleteNoteCtaEn || 'Delete Note',
    deleteNoteCtaNative: ds.deleteNoteCtaNative || 'Delete Note',
    listenedEn: ds.listenedEn || 'Listened',
    listenedNative: ds.listenedNative || 'Listened',
    notListenedEn: ds.notListenedEn || 'Not listened yet',
    notListenedNative: ds.notListenedNative || 'Not listened yet',
    markListenedEn: ds.markListenedEn || 'Mark Listened',
    markListenedNative: ds.markListenedNative || 'Mark Listened',
    listenedTodayEn: ds.listenedTodayEn || 'Listened Today',
    listenedTodayNative: ds.listenedTodayNative || 'Listened Today',
    markConfirmTitleEn: ds.markConfirmTitleEn || 'Mark as listened?',
    markConfirmTitleNative: ds.markConfirmTitleNative || 'Mark as listened?',
    markConfirmBodyEn: ds.markConfirmBodyEn || 'Mark “{title}” as listened today?',
    markConfirmBodyNative: ds.markConfirmBodyNative || 'Mark “{title}” as listened today?',
    todayConfirmTitleEn: ds.todayConfirmTitleEn || 'Update listened date to today?',
    todayConfirmTitleNative: ds.todayConfirmTitleNative || 'Update listened date to today?',
    todayConfirmBodyEn:
      ds.todayConfirmBodyEn || 'Update the last listened date for “{title}” from {date} to today?',
    todayConfirmBodyNative:
      ds.todayConfirmBodyNative ||
      'Update the last listened date for “{title}” from {date} to today?',
    unmarkCtaEn: ds.unmarkCtaEn || 'Unmark',
    unmarkCtaNative: ds.unmarkCtaNative || 'Unmark',
    unmarkConfirmTitleEn: ds.unmarkConfirmTitleEn || 'Remove listened status?',
    unmarkConfirmTitleNative: ds.unmarkConfirmTitleNative || 'Remove listened status?',
    unmarkConfirmBodyEn:
      ds.unmarkConfirmBodyEn || 'Remove the listened status and date for “{title}”?',
    unmarkConfirmBodyNative:
      ds.unmarkConfirmBodyNative || 'Remove the listened status and date for “{title}”?',
    currentDateEn: ds.currentDateEn || 'Current: {date}',
    currentDateNative: ds.currentDateNative || 'Current: {date}',
  };
}

function setDualText(el: HTMLElement, enText: string, nativeText: string): void {
  el.textContent = '';
  const enSpan = document.createElement('span');
  enSpan.setAttribute('data-ui-en', '');
  enSpan.textContent = enText;
  const nativeSpan = document.createElement('span');
  nativeSpan.setAttribute('data-ui-native', '');
  nativeSpan.textContent = nativeText;
  el.appendChild(enSpan);
  el.appendChild(nativeSpan);
}

function toLocalDateInputValue(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseLocalDateInputToTimestamp(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const candidate = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  const todayStr = toLocalDateInputValue(Date.now());
  if (value > todayStr) return null;
  if (value === todayStr) return Date.now();
  return candidate.getTime();
}

function formatShortCalendarDate(timestampMs: number): string {
  const d = new Date(timestampMs);
  const now = new Date();
  const opts: Intl.DateTimeFormatOptions =
    d.getFullYear() === now.getFullYear()
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };
  return d.toLocaleDateString('en-US', opts);
}

function formatFullCalendarDate(timestampMs: number): string {
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getCalendarDaysAgo(timestampMs: number): number {
  const now = new Date();
  const then = new Date(timestampMs);
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startThen = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime();
  return Math.max(0, Math.round((startNow - startThen) / 86_400_000));
}

function formatRelativeDayLabels(
  timestampMs: number,
  labels: TrackListLabels,
): { en: string; native: string } {
  const days = getCalendarDaysAgo(timestampMs);
  if (days === 0) {
    return { en: labels.todayEn, native: labels.todayNative };
  }
  if (days === 1) {
    return { en: labels.oneDayEn, native: labels.oneDayNative };
  }
  return {
    en: labels.daysAgoEn.replace('{n}', String(days)),
    native: labels.daysAgoNative.replace('{n}', String(days)),
  };
}

function readRowMeta(row: HTMLElement, wrap: HTMLElement) {
  const trackId = row.dataset.trackCardId || '';
  const title =
    row.dataset.trackTitle ||
    row.querySelector('.track-row__title')?.textContent?.trim() ||
    'Kirtan Recording';
  const url = row.dataset.trackUrl || undefined;
  const audioUrl = row.dataset.trackAudioUrl || undefined;
  const rawDur = row.dataset.trackDuration ? Number(row.dataset.trackDuration) : NaN;
  const durationSec = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : undefined;
  const lang: 'pa' | 'hi' =
    wrap.dataset.lang === 'hi' || document.documentElement.lang === 'hi' ? 'hi' : 'pa';
  return { id: trackId, title, url, audioUrl, durationSec, lang };
}

function resolveLastListenedTs(rec: RecordingHistoryItem | undefined): number {
  if (!rec) return 0;
  if (typeof rec.lastListenedAt === 'number' && rec.lastListenedAt > 0) {
    return rec.lastListenedAt;
  }
  return rec.listened || (rec.positionSec || 0) > 0 ? rec.updatedAt || 0 : 0;
}

function applyRowUserState(
  row: HTMLElement,
  state: RecordingHistoryItem | undefined,
  labels: TrackListLabels,
): void {
  const ts = resolveLastListenedTs(state);
  row.dataset.lastListenedTs = ts > 0 ? String(ts) : '0';

  const lastListenedEl = row.querySelector<HTMLElement>('[data-testid="track-last-listened"]');
  const noteLineEl = row.querySelector<HTMLElement>('[data-testid="track-note-line"]');
  const noteTextEl = row.querySelector<HTMLElement>('[data-testid="track-note-text"]');
  const statusEl = row.querySelector<HTMLElement>('[data-track-listened-status]');
  const markBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-mark-listened-btn"]',
  );
  const editDateBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-edit-date-btn"]',
  );
  const dateEditor = row.querySelector<HTMLElement>('[data-testid="track-date-editor"]');
  const dateCurrentEl = row.querySelector<HTMLElement>('[data-testid="track-date-current"]');
  const unmarkBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-unmark-listened-btn"]',
  );
  const addNoteBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-add-annotation-btn"]',
  );
  const deleteNoteBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-delete-note-btn"]',
  );
  const fullNoteEl = row.querySelector<HTMLElement>('[data-testid="track-annotation-full"]');
  const fullNoteBodyEl = row.querySelector<HTMLElement>(
    '[data-testid="track-annotation-full-body"]',
  );

  const isListened = Boolean(state?.listened && typeof state.lastListenedAt === 'number');
  const listenedAt =
    isListened && typeof state?.lastListenedAt === 'number' ? state.lastListenedAt : 0;
  const daysAgo = listenedAt > 0 ? getCalendarDaysAgo(listenedAt) : -1;
  const isListenedToday = isListened && daysAgo === 0;

  row.dataset.isListened = isListened ? '1' : '0';
  row.dataset.listenedAt = listenedAt > 0 ? String(listenedAt) : '';

  if (lastListenedEl) {
    lastListenedEl.classList.toggle('is-listened', isListened);
    if (isListened && listenedAt > 0) {
      const rel = formatRelativeDayLabels(listenedAt, labels);
      setDualText(lastListenedEl, `✓ ${rel.en}`, `✓ ${rel.native}`);
      lastListenedEl.title = new Date(listenedAt).toLocaleString();
    } else {
      lastListenedEl.textContent = '';
      lastListenedEl.removeAttribute('title');
    }
  }

  if (statusEl) {
    statusEl.classList.toggle('is-listened', isListened);
    if (isListened && listenedAt > 0) {
      const rel = formatRelativeDayLabels(listenedAt, labels);
      setDualText(
        statusEl,
        `✓ ${labels.listenedEn} · ${rel.en}`,
        `✓ ${labels.listenedNative} · ${rel.native}`,
      );
      if (!isListenedToday) {
        const exactSpan = document.createElement('span');
        exactSpan.className = 'track-user-panel__exact-date';
        exactSpan.textContent = `(${formatShortCalendarDate(listenedAt)})`;
        statusEl.appendChild(exactSpan);
      }
    } else {
      setDualText(statusEl, labels.notListenedEn, labels.notListenedNative);
    }
  }

  if (markBtn) {
    if (!isListened) {
      markBtn.hidden = false;
      markBtn.dataset.mode = 'mark';
      setDualText(markBtn, `✓ ${labels.markListenedEn}`, `✓ ${labels.markListenedNative}`);
    } else if (!isListenedToday) {
      markBtn.hidden = false;
      markBtn.dataset.mode = 'today';
      setDualText(markBtn, `✓ ${labels.listenedTodayEn}`, `✓ ${labels.listenedTodayNative}`);
    } else {
      markBtn.hidden = true;
      markBtn.dataset.mode = 'today';
    }
  }

  if (editDateBtn) {
    editDateBtn.hidden = !isListened;
    if (!isListened) {
      editDateBtn.setAttribute('aria-expanded', 'false');
    }
  }

  if (dateCurrentEl) {
    if (isListened && listenedAt > 0) {
      const fullDate = formatFullCalendarDate(listenedAt);
      setDualText(
        dateCurrentEl,
        labels.currentDateEn.replace('{date}', fullDate),
        labels.currentDateNative.replace('{date}', fullDate),
      );
    } else {
      dateCurrentEl.textContent = '';
    }
  }

  if (dateEditor && !isListened) {
    dateEditor.hidden = true;
  }

  if (unmarkBtn) {
    unmarkBtn.hidden = !isListened;
  }

  const note = (state?.annotation || '').trim();
  row.dataset.savedAnnotation = note;

  if (noteTextEl) {
    if (note) {
      const singleLine = note.replace(/\s+/g, ' ').trim();
      noteTextEl.textContent =
        singleLine.length > 180 ? `${singleLine.slice(0, 177).trimEnd()}…` : singleLine;
    } else {
      noteTextEl.textContent = '';
    }
  }

  if (noteLineEl) {
    noteLineEl.hidden = !note;
  }

  if (fullNoteBodyEl) {
    fullNoteBodyEl.textContent = note;
  } else if (fullNoteEl) {
    fullNoteEl.textContent = note;
  }

  if (fullNoteEl) {
    fullNoteEl.hidden = !note;
  }

  if (deleteNoteBtn) {
    deleteNoteBtn.hidden = !note;
  }

  if (addNoteBtn) {
    setDualText(
      addNoteBtn,
      note ? labels.editNoteEn : labels.addNoteEn,
      note ? labels.editNoteNative : labels.addNoteNative,
    );
  }
}

function bindExpandableRows(wrap: HTMLElement): void {
  const rows = wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"]');
  rows.forEach((row) => {
    if (row.dataset.gsExpandBound === '1') return;
    row.dataset.gsExpandBound = '1';

    const summary = row.querySelector<HTMLElement>('.track-row__summary');
    const details = row.querySelector<HTMLElement>('[data-testid="track-row-details"]');
    if (!summary || !details) return;

    const toggleRow = () => {
      const beforeTop = summary.getBoundingClientRect().top;
      const willExpand = details.hidden;
      if (willExpand) {
        wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"].is-expanded').forEach((other) => {
          if (other === row) return;
          const otherDetails = other.querySelector<HTMLElement>('[data-testid="track-row-details"]');
          const otherSummary = other.querySelector<HTMLElement>('.track-row__summary');
          const otherEditor = other.querySelector<HTMLElement>('[data-testid="track-annotation-editor"]');
          const otherDateEditor = other.querySelector<HTMLElement>('[data-testid="track-date-editor"]');
          const otherEditDateBtn = other.querySelector<HTMLElement>('[data-testid="track-edit-date-btn"]');
          if (otherDetails) otherDetails.hidden = true;
          if (otherEditor) otherEditor.hidden = true;
          if (otherDateEditor) otherDateEditor.hidden = true;
          otherEditDateBtn?.setAttribute('aria-expanded', 'false');
          other.classList.remove('is-expanded');
          otherSummary?.setAttribute('aria-expanded', 'false');
        });
      }
      details.hidden = !willExpand;
      row.classList.toggle('is-expanded', willExpand);
      summary.setAttribute('aria-expanded', String(willExpand));
      if (!willExpand) {
        const editor = row.querySelector<HTMLElement>('[data-testid="track-annotation-editor"]');
        const dateEditor = row.querySelector<HTMLElement>('[data-testid="track-date-editor"]');
        const editDateBtn = row.querySelector<HTMLElement>('[data-testid="track-edit-date-btn"]');
        if (editor) editor.hidden = true;
        if (dateEditor) dateEditor.hidden = true;
        editDateBtn?.setAttribute('aria-expanded', 'false');
      }
      const afterTop = summary.getBoundingClientRect().top;
      const deltaY = afterTop - beforeTop;
      if (Math.abs(deltaY) > 0.5) {
        window.scrollBy({ top: deltaY, left: 0, behavior: 'instant' });
      }
    };

    summary.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select, .gs-info-tip')) return;
      toggleRow();
    });

    summary.addEventListener('keydown', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select, .gs-info-tip')) return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        toggleRow();
      }
    });
  });
}

const DOWNLOAD_LINK_SELECTOR =
  '[data-testid="track-download-btn"], [data-testid="track-expanded-download-btn"], [data-testid="track-detail-download-btn"]';
const DOWNLOAD_COMPLETE_RESET_MS = 2800;

const buttonResetTimers = new WeakMap<HTMLElement, number>();
let downloadToastRunId = 0;
let downloadToastHideTimer: number | null = null;

interface DownloadStatusStrings {
  downloading: string;
  downloadingPct: (pct: number) => string;
  downloaded: string;
  toastDownloading: (title: string) => string;
  toastDownloadingPct: (title: string, pct: number) => string;
  toastDownloaded: (title: string) => string;
}

function getDownloadStatusStrings(): DownloadStatusStrings {
  const isStrict = document.documentElement.getAttribute('data-ui') === 'strict';
  if (!isStrict) {
    return {
      downloading: 'Downloading…',
      downloadingPct: (pct) => `Downloading ${pct}%`,
      downloaded: 'Downloaded',
      toastDownloading: (title) => `Downloading ${title}…`,
      toastDownloadingPct: (title, pct) => `Downloading ${title}… ${pct}%`,
      toastDownloaded: (title) => `Download started — ${title}`,
    };
  }
  if (document.documentElement.lang === 'hi') {
    return {
      downloading: 'डाउनलोड हो रहा है…',
      downloadingPct: (pct) => `डाउनलोड हो रहा है ${pct}%`,
      downloaded: 'डाउनलोड हो गया',
      toastDownloading: (title) => `${title} डाउनलोड हो रहा है…`,
      toastDownloadingPct: (title, pct) => `${title} डाउनलोड हो रहा है… ${pct}%`,
      toastDownloaded: (title) => `डाउनलोड शुरू हुआ — ${title}`,
    };
  }
  return {
    downloading: 'ਡਾਊਨਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…',
    downloadingPct: (pct) => `ਡਾਊਨਲੋਡ ਹੋ ਰਿਹਾ ਹੈ ${pct}%`,
    downloaded: 'ਡਾਊਨਲੋਡ ਹੋ ਗਿਆ',
    toastDownloading: (title) => `${title} ਡਾਊਨਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…`,
    toastDownloadingPct: (title, pct) => `${title} ਡਾਊਨਲੋਡ ਹੋ ਰਿਹਾ ਹੈ… ${pct}%`,
    toastDownloaded: (title) => `ਡਾਊਨਲੋਡ ਸ਼ੁਰੂ ਹੋਇਆ — ${title}`,
  };
}

function ensureDownloadToast(): HTMLElement {
  const existing = document.body.querySelector<HTMLElement>('[data-testid="download-toast"]');
  if (existing) return existing;

  const toast = document.createElement('div');
  toast.className = 'download-toast';
  toast.setAttribute('data-testid', 'download-toast');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.hidden = true;

  const spinner = document.createElement('span');
  spinner.className = 'download-toast__spinner';
  spinner.setAttribute('aria-hidden', 'true');

  const check = document.createElement('span');
  check.className = 'download-toast__check';
  check.setAttribute('aria-hidden', 'true');
  check.textContent = '✓';

  const text = document.createElement('span');
  text.className = 'download-toast__text';
  text.setAttribute('data-dl-toast-text', '');

  const bar = document.createElement('span');
  bar.className = 'download-toast__bar';
  bar.setAttribute('aria-hidden', 'true');

  const barFill = document.createElement('span');
  barFill.className = 'download-toast__bar-fill';
  bar.appendChild(barFill);

  toast.append(spinner, check, text, bar);
  document.body.appendChild(toast);
  return toast;
}

function getSyncedDownloadButtons(link: HTMLAnchorElement): HTMLAnchorElement[] {
  const row = link.closest<HTMLElement>('[data-testid="track-row"]');
  if (!row) return [link];
  const buttons = Array.from(
    row.querySelectorAll<HTMLAnchorElement>(
      '[data-testid="track-download-btn"], [data-testid="track-expanded-download-btn"]',
    ),
  );
  return buttons.length > 0 ? buttons : [link];
}

function clearButtonResetTimer(btn: HTMLElement): void {
  const timer = buttonResetTimers.get(btn);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    buttonResetTimers.delete(btn);
  }
}

function restoreDownloadButtonIdle(btn: HTMLElement): void {
  clearButtonResetTimer(btn);
  btn.classList.remove('is-downloading', 'is-downloaded');
  btn.removeAttribute('aria-busy');
  btn.style.removeProperty('--dl-progress');
  const labelEl = btn.querySelector<HTMLElement>('[data-dl-label]');
  if (labelEl && labelEl.dataset.dlIdleHtml !== undefined) {
    labelEl.innerHTML = labelEl.dataset.dlIdleHtml;
  }
}

function hideDownloadToast(runId: number): void {
  if (runId !== downloadToastRunId) return;
  if (downloadToastHideTimer !== null) {
    window.clearTimeout(downloadToastHideTimer);
    downloadToastHideTimer = null;
  }
  const toast = document.body.querySelector<HTMLElement>('[data-testid="download-toast"]');
  if (!toast) return;
  toast.hidden = true;
  toast.classList.remove('is-downloading', 'is-indeterminate', 'is-downloaded');
  toast.style.removeProperty('--dl-progress');
}

export function bindDirectDownloadLinks(root: ParentNode = document): void {
  const downloadLinks = root.querySelectorAll<HTMLAnchorElement>(DOWNLOAD_LINK_SELECTOR);

  downloadLinks.forEach((link) => {
    if (link.dataset.gsDirectDlBound === '1') return;
    link.dataset.gsDirectDlBound = '1';

    link.addEventListener('click', async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      // Emit gs:media-download if BaseLayout's initDownloadEventButtons hasn't bound this link
      if (link.dataset.gsDownloadBound !== '1' && link.dataset.downloadItemId) {
        window.dispatchEvent(
          new CustomEvent('gs:media-download', {
            detail: {
              itemId: link.dataset.downloadItemId,
              itemType: link.dataset.downloadItemType === 'recording' ? 'recording' : 'book',
              lang: document.documentElement.lang === 'hi' ? 'hi' : 'pa',
            },
          }),
        );
      }

      const syncedButtons = getSyncedDownloadButtons(link);
      if (syncedButtons.some((btn) => btn.classList.contains('is-downloading'))) return;

      const url = link.getAttribute('href') || '';
      if (!url) return;
      const filename =
        link.dataset.downloadFilename || link.getAttribute('download') || 'kirtan.mp3';
      const trackTitle =
        link.dataset.downloadTitle ||
        link.closest<HTMLElement>('[data-testid="track-row"]')?.dataset.trackTitle ||
        filename;

      const strings = getDownloadStatusStrings();
      const runId = ++downloadToastRunId;
      if (downloadToastHideTimer !== null) {
        window.clearTimeout(downloadToastHideTimer);
        downloadToastHideTimer = null;
      }

      // Synchronous immediate visual feedback on click (0ms delay)
      syncedButtons.forEach((btn) => {
        clearButtonResetTimer(btn);
        btn.classList.remove('is-downloaded');
        btn.classList.add('is-downloading');
        btn.setAttribute('aria-busy', 'true');
        btn.style.setProperty('--dl-progress', '0%');
        const labelEl = btn.querySelector<HTMLElement>('[data-dl-label]');
        if (labelEl) {
          if (labelEl.dataset.dlIdleHtml === undefined) {
            labelEl.dataset.dlIdleHtml = labelEl.innerHTML;
          }
          labelEl.textContent = strings.downloading;
        }
      });

      const toast = ensureDownloadToast();
      toast.classList.remove('is-downloaded');
      toast.classList.add('is-downloading', 'is-indeterminate');
      toast.style.setProperty('--dl-progress', '0%');
      const toastTextEl = toast.querySelector<HTMLElement>('[data-dl-toast-text]');
      if (toastTextEl) {
        toastTextEl.textContent = strings.toastDownloading(trackTitle);
      }
      toast.hidden = false;

      try {
        const res = await fetch(url, { mode: 'cors', cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const contentLengthHeader = res.headers.get('content-length');
        const totalBytes = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : 0;
        const contentType = res.headers.get('content-type') || 'audio/mpeg';

        let blob: Blob;
        if (res.body && Number.isFinite(totalBytes) && totalBytes > 0) {
          const reader = res.body.getReader();
          const chunks: Uint8Array[] = [];
          let receivedBytes = 0;
          let lastPct = -1;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.byteLength > 0) {
              chunks.push(value);
              receivedBytes += value.byteLength;
              const pct = Math.min(100, Math.max(0, Math.round((receivedBytes / totalBytes) * 100)));
              if (pct !== lastPct) {
                lastPct = pct;
                const pctValue = `${pct}%`;
                syncedButtons.forEach((btn) => {
                  btn.style.setProperty('--dl-progress', pctValue);
                  const labelEl = btn.querySelector<HTMLElement>('[data-dl-label]');
                  if (labelEl) {
                    labelEl.textContent = strings.downloadingPct(pct);
                  }
                });
                if (runId === downloadToastRunId) {
                  const activeToast = ensureDownloadToast();
                  activeToast.classList.remove('is-indeterminate');
                  activeToast.style.setProperty('--dl-progress', pctValue);
                  const activeText = activeToast.querySelector<HTMLElement>('[data-dl-toast-text]');
                  if (activeText) {
                    activeText.textContent = strings.toastDownloadingPct(trackTitle, pct);
                  }
                }
              }
            }
          }

          blob = new Blob(chunks as BlobPart[], { type: contentType });
        } else {
          blob = await res.blob();
        }

        const blobUrl = URL.createObjectURL(blob);
        const tempAnchor = document.createElement('a');
        tempAnchor.href = blobUrl;
        tempAnchor.download = filename;
        tempAnchor.style.display = 'none';
        document.body.appendChild(tempAnchor);
        tempAnchor.click();
        tempAnchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

        syncedButtons.forEach((btn) => {
          btn.classList.remove('is-downloading');
          btn.removeAttribute('aria-busy');
          btn.classList.add('is-downloaded');
          btn.style.setProperty('--dl-progress', '100%');
          const labelEl = btn.querySelector<HTMLElement>('[data-dl-label]');
          if (labelEl) {
            labelEl.textContent = strings.downloaded;
          }
          clearButtonResetTimer(btn);
          const timer = window.setTimeout(() => {
            restoreDownloadButtonIdle(btn);
          }, DOWNLOAD_COMPLETE_RESET_MS);
          buttonResetTimers.set(btn, timer);
        });

        if (runId === downloadToastRunId) {
          const activeToast = ensureDownloadToast();
          activeToast.classList.remove('is-downloading', 'is-indeterminate');
          activeToast.classList.add('is-downloaded');
          activeToast.style.setProperty('--dl-progress', '100%');
          const activeText = activeToast.querySelector<HTMLElement>('[data-dl-toast-text]');
          if (activeText) {
            activeText.textContent = strings.toastDownloaded(trackTitle);
          }
          activeToast.hidden = false;
          downloadToastHideTimer = window.setTimeout(() => {
            hideDownloadToast(runId);
          }, DOWNLOAD_COMPLETE_RESET_MS);
        }
      } catch {
        syncedButtons.forEach((btn) => {
          restoreDownloadButtonIdle(btn);
        });
        hideDownloadToast(runId);
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    });
  });
}

let activeTrackModal: HTMLElement | null = null;
let pendingTrackModalConfirm: (() => Promise<void>) | null = null;
let trackModalReturnFocusEl: HTMLElement | null = null;
let isTrackModalBusy = false;

function closeTrackConfirmModal(restoreFocus = true, force = false): void {
  if (isTrackModalBusy && !force) return;
  const modal =
    activeTrackModal ??
    document.querySelector<HTMLElement>('[data-testid="track-confirm-modal"]');
  if (modal) {
    modal.hidden = true;
  }
  activeTrackModal = null;
  pendingTrackModalConfirm = null;
  const returnTarget = trackModalReturnFocusEl;
  trackModalReturnFocusEl = null;
  if (restoreFocus && returnTarget && returnTarget.isConnected) {
    returnTarget.focus();
  }
}

function bindTrackConfirmModal(wrap: HTMLElement): void {
  const modal = wrap.querySelector<HTMLElement>('[data-testid="track-confirm-modal"]');
  if (!modal || modal.dataset.gsModalBound === '1') return;
  modal.dataset.gsModalBound = '1';

  const cancelBtn = modal.querySelector<HTMLButtonElement>(
    '[data-testid="track-confirm-modal-cancel"]',
  );
  const confirmBtn = modal.querySelector<HTMLButtonElement>(
    '[data-testid="track-confirm-modal-confirm"]',
  );

  cancelBtn?.addEventListener('click', () => {
    closeTrackConfirmModal(true);
  });

  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) {
      closeTrackConfirmModal(true);
    }
  });

  confirmBtn?.addEventListener('click', async () => {
    if (!pendingTrackModalConfirm || isTrackModalBusy) return;
    const action = pendingTrackModalConfirm;
    isTrackModalBusy = true;
    confirmBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    try {
      await action();
    } finally {
      isTrackModalBusy = false;
      confirmBtn.disabled = false;
      if (cancelBtn) cancelBtn.disabled = false;
    }
  });
}

function openTrackConfirmModal(
  wrap: HTMLElement,
  opts: {
    titleEn: string;
    titleNative: string;
    bodyEn: string;
    bodyNative: string;
    ctaEn: string;
    ctaNative: string;
    variant?: 'primary' | 'danger';
    triggerEl: HTMLElement | null;
    onConfirm: () => Promise<void>;
  },
): void {
  const modal =
    wrap.querySelector<HTMLElement>('[data-testid="track-confirm-modal"]') ??
    document.getElementById('gs-track-confirm-modal');
  if (!modal) return;
  bindTrackConfirmModal(wrap);

  const dialogEl = modal.querySelector<HTMLElement>('[data-modal-dialog], .gs-modal');
  const iconEl = modal.querySelector<HTMLElement>('[data-modal-icon], .gs-modal__icon');
  const titleEl = modal.querySelector<HTMLElement>('[data-modal-title]');
  const bodyEl = modal.querySelector<HTMLElement>('[data-modal-body]');
  const confirmBtn = modal.querySelector<HTMLButtonElement>(
    '[data-testid="track-confirm-modal-confirm"]',
  );
  const cancelBtn = modal.querySelector<HTMLButtonElement>(
    '[data-testid="track-confirm-modal-cancel"]',
  );

  const isPrimary = opts.variant === 'primary';
  dialogEl?.classList.toggle('gs-modal--primary', isPrimary);
  if (iconEl) iconEl.textContent = isPrimary ? '✓' : '⚠';

  if (titleEl) setDualText(titleEl, opts.titleEn, opts.titleNative);
  if (bodyEl) setDualText(bodyEl, opts.bodyEn, opts.bodyNative);
  if (confirmBtn) {
    confirmBtn.disabled = false;
    confirmBtn.className = isPrimary ? 'btn btn-primary' : 'btn btn-danger';
    setDualText(confirmBtn, opts.ctaEn, opts.ctaNative);
  }
  if (cancelBtn) {
    cancelBtn.disabled = false;
  }

  activeTrackModal = modal;
  pendingTrackModalConfirm = opts.onConfirm;
  trackModalReturnFocusEl = opts.triggerEl;
  modal.hidden = false;
  (cancelBtn ?? confirmBtn)?.focus();
}

function bindSignedInRowControls(wrap: HTMLElement, labels: TrackListLabels): void {
  bindTrackConfirmModal(wrap);
  const rows = wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"]');
  rows.forEach((row) => {
    const panel = row.querySelector<HTMLElement>('[data-testid="track-user-panel"]');
    if (!panel || panel.dataset.gsUserPanelBound === '1') return;
    panel.dataset.gsUserPanelBound = '1';

    const markBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-mark-listened-btn"]',
    );
    const editDateBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-edit-date-btn"]',
    );
    const dateEditor = panel.querySelector<HTMLElement>('[data-testid="track-date-editor"]');
    const dateInput = panel.querySelector<HTMLInputElement>('[data-testid="track-date-input"]');
    const dateSaveBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-date-save-btn"]',
    );
    const dateCancelBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-date-cancel-btn"]',
    );
    const unmarkBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-unmark-listened-btn"]',
    );
    const addNoteBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-add-annotation-btn"]',
    );
    const deleteNoteBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-delete-note-btn"]',
    );
    const editor = panel.querySelector<HTMLElement>('[data-testid="track-annotation-editor"]');
    const textarea = panel.querySelector<HTMLTextAreaElement>(
      '[data-testid="track-annotation-input"]',
    );
    const saveBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-annotation-save"]',
    );
    const cancelBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-annotation-cancel"]',
    );

    function syncDateSaveEnabled(): void {
      if (!dateInput || !dateSaveBtn) return;
      const val = dateInput.value.trim();
      const todayStr = toLocalDateInputValue(Date.now());
      const currentTs = Number(row.dataset.listenedAt || '0');
      const currentStr = currentTs > 0 ? toLocalDateInputValue(currentTs) : '';
      const parsed = parseLocalDateInputToTimestamp(val);
      dateSaveBtn.disabled = parsed === null || val > todayStr || val === currentStr;
    }

    function closeDateEditor(restoreFocus = false): void {
      if (!dateEditor) return;
      dateEditor.hidden = true;
      editDateBtn?.setAttribute('aria-expanded', 'false');
      if (restoreFocus) {
        editDateBtn?.focus();
      }
    }

    function openDateEditor(): void {
      if (!dateEditor || !dateInput) return;
      if (editor) editor.hidden = true;
      const todayStr = toLocalDateInputValue(Date.now());
      const currentTs = Number(row.dataset.listenedAt || '0');
      dateInput.max = todayStr;
      dateInput.value = currentTs > 0 ? toLocalDateInputValue(currentTs) : todayStr;
      syncDateSaveEnabled();
      dateEditor.hidden = false;
      editDateBtn?.setAttribute('aria-expanded', 'true');
      dateInput.focus();
    }

    editDateBtn?.addEventListener('click', () => {
      if (!dateEditor) return;
      if (dateEditor.hidden) {
        openDateEditor();
      } else {
        closeDateEditor(false);
      }
    });

    dateInput?.addEventListener('input', syncDateSaveEnabled);
    dateInput?.addEventListener('change', syncDateSaveEnabled);

    dateInput?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && dateSaveBtn && !dateSaveBtn.disabled) {
        ev.preventDefault();
        dateSaveBtn.click();
      }
    });

    dateEditor?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closeDateEditor(true);
      }
    });

    dateCancelBtn?.addEventListener('click', () => {
      closeDateEditor(true);
    });

    dateSaveBtn?.addEventListener('click', async () => {
      if (!dateInput) return;
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      const parsedTs = parseLocalDateInputToTimestamp(dateInput.value);
      if (parsedTs === null) return;
      dateSaveBtn.disabled = true;
      try {
        const updated = await markTrackListened({
          ...meta,
          lastListenedAt: parsedTs,
          incrementCount: false,
        });
        applyRowUserState(row, updated, labels);
        closeDateEditor(true);
        if (getToolbarState()?.sortField === 'last-listened') {
          applyKirtanSort();
        }
      } finally {
        syncDateSaveEnabled();
      }
    });

    markBtn?.addEventListener('click', () => {
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      const isAlreadyListened = row.dataset.isListened === '1';
      const currentTs = Number(row.dataset.listenedAt || '0');
      const formattedCurrentDate =
        currentTs > 0 ? formatFullCalendarDate(currentTs) : labels.todayEn;

      openTrackConfirmModal(wrap, {
        titleEn: isAlreadyListened ? labels.todayConfirmTitleEn : labels.markConfirmTitleEn,
        titleNative: isAlreadyListened
          ? labels.todayConfirmTitleNative
          : labels.markConfirmTitleNative,
        bodyEn: (isAlreadyListened ? labels.todayConfirmBodyEn : labels.markConfirmBodyEn)
          .replace('{title}', meta.title)
          .replace('{date}', formattedCurrentDate),
        bodyNative: (
          isAlreadyListened ? labels.todayConfirmBodyNative : labels.markConfirmBodyNative
        )
          .replace('{title}', meta.title)
          .replace('{date}', formattedCurrentDate),
        ctaEn: isAlreadyListened ? labels.listenedTodayEn : labels.markListenedEn,
        ctaNative: isAlreadyListened ? labels.listenedTodayNative : labels.markListenedNative,
        variant: 'primary',
        triggerEl: markBtn,
        onConfirm: async () => {
          const updated = await markTrackListened(meta);
          applyRowUserState(row, updated, labels);
          closeDateEditor(false);
          if (getToolbarState()?.sortField === 'last-listened') {
            applyKirtanSort();
          }
          closeTrackConfirmModal(false, true);
          if (editDateBtn && !editDateBtn.hidden) {
            editDateBtn.focus();
          } else {
            addNoteBtn?.focus();
          }
        },
      });
    });

    unmarkBtn?.addEventListener('click', () => {
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      openTrackConfirmModal(wrap, {
        titleEn: labels.unmarkConfirmTitleEn,
        titleNative: labels.unmarkConfirmTitleNative,
        bodyEn: labels.unmarkConfirmBodyEn.replace('{title}', meta.title),
        bodyNative: labels.unmarkConfirmBodyNative.replace('{title}', meta.title),
        ctaEn: labels.unmarkCtaEn,
        ctaNative: labels.unmarkCtaNative,
        variant: 'danger',
        triggerEl: unmarkBtn,
        onConfirm: async () => {
          const updated = await unmarkTrackListened(meta.id);
          applyRowUserState(row, updated ?? undefined, labels);
          closeDateEditor(false);
          if (getToolbarState()?.sortField === 'last-listened') {
            applyKirtanSort();
          }
          closeTrackConfirmModal(false, true);
          if (markBtn && !markBtn.hidden) {
            markBtn.focus();
          } else {
            addNoteBtn?.focus();
          }
        },
      });
    });

    addNoteBtn?.addEventListener('click', () => {
      if (!editor || !textarea) return;
      closeDateEditor(false);
      textarea.value = row.dataset.savedAnnotation || '';
      const mode = document.documentElement.getAttribute('data-ui') === 'strict' ? 'strict' : 'simple';
      const ph = mode === 'strict' ? textarea.dataset.placeholderNative : textarea.dataset.placeholderEn;
      if (ph) textarea.placeholder = ph;
      editor.hidden = false;
      textarea.focus();
    });

    deleteNoteBtn?.addEventListener('click', () => {
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      openTrackConfirmModal(wrap, {
        titleEn: labels.deleteNoteTitleEn,
        titleNative: labels.deleteNoteTitleNative,
        bodyEn: labels.deleteNoteBodyEn.replace('{title}', meta.title),
        bodyNative: labels.deleteNoteBodyNative.replace('{title}', meta.title),
        ctaEn: labels.deleteNoteCtaEn,
        ctaNative: labels.deleteNoteCtaNative,
        triggerEl: deleteNoteBtn,
        onConfirm: async () => {
          const updated = await saveTrackAnnotation({
            ...meta,
            annotation: '',
          });
          applyRowUserState(row, updated, labels);
          if (editor) editor.hidden = true;
          const filterInput = document.querySelector<HTMLInputElement>(
            '[data-testid="kirtan-filter"]',
          );
          if (filterInput && filterInput.value.trim().length > 0) {
            applyKirtanFilter();
          }
          closeTrackConfirmModal(false, true);
          addNoteBtn?.focus();
        },
      });
    });

    cancelBtn?.addEventListener('click', () => {
      if (!editor) return;
      editor.hidden = true;
    });

    saveBtn?.addEventListener('click', async () => {
      if (!editor || !textarea) return;
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      saveBtn.disabled = true;
      try {
        const updated = await saveTrackAnnotation({
          ...meta,
          annotation: textarea.value,
        });
        applyRowUserState(row, updated, labels);
        editor.hidden = true;
        const filterInput = document.querySelector<HTMLInputElement>(
          '[data-testid="kirtan-filter"]',
        );
        if (filterInput && filterInput.value.trim().length > 0) {
          applyKirtanFilter();
        }
      } finally {
        saveBtn.disabled = false;
      }
    });
  });
}

const inflightHydrations = new WeakSet<HTMLElement>();
const pendingHydrations = new WeakSet<HTMLElement>();

type VideoFilter = 'all' | 'with-video' | 'no-video';
type DurationFilter = 'all' | 'short' | 'hour' | 'full' | 'custom';
type SortField = 'title' | 'last-listened' | 'duration';
type SortDir = 'asc' | 'desc';

interface KirtanFilterSortState {
  starredOnly: boolean;
  video: VideoFilter;
  duration: DurationFilter;
  sliderMax: number;
  customMinMin: number;
  customMaxMin: number;
  sortField: SortField;
  sortDir: SortDir;
}

const toolbarStates = new WeakMap<HTMLElement, KirtanFilterSortState>();
let bookmarkedTrackIds = new Set<string>();
let bookmarksHydrated = false;

const COLLATOR_EN = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const COLLATOR_PA = new Intl.Collator('pa', { numeric: true, sensitivity: 'base' });
const COLLATOR_HI = new Intl.Collator('hi', { numeric: true, sensitivity: 'base' });

function getToolbarState(): KirtanFilterSortState | null {
  const host =
    document.querySelector<HTMLElement>('[data-testid="kirtan-toolbar"]') ??
    document.querySelector<HTMLElement>('[data-testid="track-list-wrap"]');
  if (!host) return null;
  let state = toolbarStates.get(host);
  if (!state) {
    const customPanel = document.querySelector<HTMLElement>(
      '[data-testid="filter-dur-custom-panel"]',
    );
    const rawMax = customPanel?.dataset.maxMin ? Number(customPanel.dataset.maxMin) : 120;
    const sliderMax = Number.isFinite(rawMax) && rawMax > 0 ? Math.round(rawMax) : 120;
    state = {
      starredOnly: false,
      video: 'all',
      duration: 'all',
      sliderMax,
      customMinMin: 0,
      customMaxMin: sliderMax,
      sortField: 'title',
      sortDir: 'asc',
    };
    toolbarStates.set(host, state);
  }
  return state;
}

async function hydrateBookmarksFilterState(): Promise<void> {
  const bookmarks = await listBookmarks();
  const next = new Set<string>();
  for (const bm of bookmarks) {
    if (!bm || !bm.id) continue;
    if (bm.itemType === 'recording' || bm.id.startsWith('recording:')) {
      next.add(bm.id.replace(/^recording:/, ''));
    }
  }
  bookmarkedTrackIds = next;
  bookmarksHydrated = true;
  const state = getToolbarState();
  if (state?.starredOnly) {
    applyKirtanFilter();
  }
}

async function hydrateLastListenedTimestamps(wrap: HTMLElement): Promise<void> {
  const states = await getRecordingUserStates();
  const rows = wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"]');
  rows.forEach((row) => {
    const id = row.dataset.trackCardId;
    const rec = id ? states.get(id) : undefined;
    const ts = resolveLastListenedTs(rec);
    row.dataset.lastListenedTs = ts > 0 ? String(ts) : '0';
  });
  const toolbarState = getToolbarState();
  if (toolbarState?.sortField === 'last-listened') {
    applyKirtanSort();
  }
}

async function hydrateSignedInState(wrap: HTMLElement): Promise<void> {
  if (inflightHydrations.has(wrap)) {
    pendingHydrations.add(wrap);
    return;
  }
  inflightHydrations.add(wrap);

  try {
    const userCols = wrap.querySelectorAll<HTMLElement>('.track-row__user-cols');
    const userPanels = wrap.querySelectorAll<HTMLElement>('[data-testid="track-user-panel"]');
    const noteLines = wrap.querySelectorAll<HTMLElement>('[data-testid="track-note-line"]');
    const fullNoteBoxes = wrap.querySelectorAll<HTMLElement>('[data-testid="track-annotation-full"]');
    const deleteNoteBtns = wrap.querySelectorAll<HTMLElement>('[data-testid="track-delete-note-btn"]');

    const signedIn = await isUserSignedIn();
    if (!signedIn) {
      wrap.classList.remove('is-signed-in');
      userCols.forEach((el) => {
        el.hidden = true;
      });
      userPanels.forEach((el) => {
        el.hidden = true;
      });
      noteLines.forEach((el) => {
        el.hidden = true;
      });
      fullNoteBoxes.forEach((el) => {
        el.hidden = true;
      });
      deleteNoteBtns.forEach((el) => {
        el.hidden = true;
      });
      wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"]').forEach((row) => {
        row.dataset.savedAnnotation = '';
      });
      await hydrateLastListenedTimestamps(wrap);
      return;
    }

    const labels = readWrapLabels(wrap);
    wrap.classList.add('is-signed-in');
    userCols.forEach((el) => {
      el.hidden = false;
    });
    userPanels.forEach((el) => {
      el.hidden = false;
    });

    bindSignedInRowControls(wrap, labels);

    const states = await getRecordingUserStates();
    const rows = wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"]');
    rows.forEach((row) => {
      const id = row.dataset.trackCardId;
      const rec = id ? states.get(id) : undefined;
      applyRowUserState(row, rec, labels);
    });

    const toolbarState = getToolbarState();
    if (toolbarState?.sortField === 'last-listened') {
      applyKirtanSort();
    }

    // Re-apply active filter if user has typed a query so newly hydrated annotations match live
    const filterInput = document.querySelector<HTMLInputElement>('[data-testid="kirtan-filter"]');
    if (filterInput && filterInput.value.trim().length > 0) {
      applyKirtanFilter();
    }
  } finally {
    inflightHydrations.delete(wrap);
    if (pendingHydrations.has(wrap)) {
      pendingHydrations.delete(wrap);
      if (wrap.isConnected) {
        void hydrateSignedInState(wrap);
      }
    }
  }
}

function syncCustomDurationUi(state: KirtanFilterSortState): void {
  const panel = document.querySelector<HTMLElement>('[data-testid="filter-dur-custom-panel"]');
  const slider = document.querySelector<HTMLElement>('[data-testid="filter-dur-slider"]');
  const minInput = document.querySelector<HTMLInputElement>('[data-testid="filter-dur-min"]');
  const maxInput = document.querySelector<HTMLInputElement>('[data-testid="filter-dur-max"]');
  const readout = document.querySelector<HTMLElement>('[data-testid="filter-dur-custom-readout"]');

  if (panel) {
    panel.hidden = state.duration !== 'custom';
  }
  if (minInput) {
    minInput.value = String(state.customMinMin);
    minInput.style.zIndex = state.customMinMin >= state.sliderMax - 5 ? '4' : '';
  }
  if (maxInput) {
    maxInput.value = String(state.customMaxMin);
  }
  if (slider) {
    const minPct = state.sliderMax > 0 ? (state.customMinMin / state.sliderMax) * 100 : 0;
    const maxPct = state.sliderMax > 0 ? (state.customMaxMin / state.sliderMax) * 100 : 100;
    slider.style.setProperty('--range-min', `${minPct.toFixed(2)}%`);
    slider.style.setProperty('--range-max', `${maxPct.toFixed(2)}%`);
  }
  if (readout) {
    readout.textContent = `${state.customMinMin}m – ${state.customMaxMin}m`;
  }
}

function syncFilterButtonStates(state: KirtanFilterSortState): void {
  const starredBtn = document.querySelector<HTMLButtonElement>('[data-testid="filter-starred"]');
  if (starredBtn) {
    starredBtn.setAttribute('aria-pressed', String(state.starredOnly));
  }

  document.querySelectorAll<HTMLButtonElement>('[data-filter-video]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.filterVideo === state.video));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-filter-duration]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.filterDuration === state.duration));
  });

  syncCustomDurationUi(state);
}

function syncSortUi(state: KirtanFilterSortState): void {
  const isStrict = document.documentElement.getAttribute('data-ui') === 'strict';
  document.querySelectorAll<HTMLButtonElement>('[data-sort-col]').forEach((btn) => {
    const col = btn.dataset.sortCol;
    if (col !== 'title' && col !== 'last-listened' && col !== 'duration') return;

    const btnState: 'none' | 'asc' | 'desc' = state.sortField === col ? state.sortDir : 'none';
    btn.dataset.sortState = btnState;

    const headerCell = btn.closest<HTMLElement>('[role="columnheader"]');
    if (headerCell) {
      headerCell.setAttribute(
        'aria-sort',
        btnState === 'asc' ? 'ascending' : btnState === 'desc' ? 'descending' : 'none',
      );
    }

    const ds = btn.dataset;
    const colEn = ds.colEn || col;
    const colNative = ds.colNative || colEn;
    const ascEn = ds.ascEn || 'Ascending';
    const ascNative = ds.ascNative || ascEn;
    const descEn = ds.descEn || 'Descending';
    const descNative = ds.descNative || descEn;
    const resetEn = ds.resetEn || 'Click again to return to Title A→Z';
    const resetNative = ds.resetNative || resetEn;

    let en: string;
    let native: string;
    if (btnState === 'none') {
      const firstDir: SortDir = col === 'last-listened' ? 'desc' : 'asc';
      en = `${colEn}: ${firstDir === 'desc' ? descEn : ascEn}`;
      native = `${colNative}: ${firstDir === 'desc' ? descNative : ascNative}`;
    } else if (btnState === 'asc') {
      const resetsNext = col === 'last-listened';
      en = resetsNext ? `${colEn}: ${ascEn} (${resetEn})` : `${colEn}: ${ascEn}`;
      native = resetsNext ? `${colNative}: ${ascNative} (${resetNative})` : `${colNative}: ${ascNative}`;
    } else {
      const resetsNext = col === 'duration';
      en = resetsNext ? `${colEn}: ${descEn} (${resetEn})` : `${colEn}: ${descEn}`;
      native = resetsNext ? `${colNative}: ${descNative} (${resetNative})` : `${colNative}: ${descNative}`;
    }

    const active = isStrict ? native : en;
    btn.dataset.labelEn = en;
    btn.dataset.labelNative = native;
    btn.setAttribute('aria-label', active);
    btn.setAttribute('title', active);
  });
}

function bindSortColumnHeaders(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-sort-col]').forEach((btn) => {
    if (btn.dataset.gsSortBound === '1') return;
    btn.dataset.gsSortBound = '1';

    btn.addEventListener('click', () => {
      const state = getToolbarState();
      if (!state) return;
      const col = btn.dataset.sortCol;
      if (col !== 'title' && col !== 'last-listened' && col !== 'duration') return;

      if (col === 'title') {
        if (state.sortField !== 'title') {
          state.sortField = 'title';
          state.sortDir = 'asc';
        } else {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        }
      } else if (col === 'last-listened') {
        if (state.sortField !== 'last-listened') {
          state.sortField = 'last-listened';
          state.sortDir = 'desc';
        } else if (state.sortDir === 'desc') {
          state.sortDir = 'asc';
        } else {
          state.sortField = 'title';
          state.sortDir = 'asc';
        }
      } else {
        if (state.sortField !== 'duration') {
          state.sortField = 'duration';
          state.sortDir = 'asc';
        } else if (state.sortDir === 'asc') {
          state.sortDir = 'desc';
        } else {
          state.sortField = 'title';
          state.sortDir = 'asc';
        }
      }

      applyKirtanSort();
    });
  });
}

export function applyKirtanSort(): void {
  const state = getToolbarState();
  if (!state) return;

  const isStrict = document.documentElement.getAttribute('data-ui') === 'strict';
  const lang: 'pa' | 'hi' = document.documentElement.lang === 'hi' ? 'hi' : 'pa';
  const nativeCollator = lang === 'hi' ? COLLATOR_HI : COLLATOR_PA;
  const dirFactor = state.sortDir === 'desc' ? -1 : 1;

  document.querySelectorAll<HTMLUListElement>('[data-testid="track-list-wrap"] ul.track-list').forEach((ul) => {
    const origDomOrder = Array.from(
      ul.querySelectorAll<HTMLLIElement>(':scope > [data-testid="track-row"]'),
    );
    if (origDomOrder.length <= 1) return;
    const rows = origDomOrder.slice();

    const getOrigIndex = (row: HTMLElement): number => {
      const n = Number(row.dataset.origIndex);
      return Number.isFinite(n) ? n : 0;
    };

    const getDuration = (row: HTMLElement): number | null => {
      const raw = row.dataset.trackDuration;
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
    };

    rows.sort((a, b) => {
      if (state.sortField === 'title') {
        const hasNumA = Boolean(a.dataset.lectureNum);
        const hasNumB = Boolean(b.dataset.lectureNum);
        let cmp = 0;
        if (hasNumA && hasNumB) {
          cmp = getOrigIndex(a) - getOrigIndex(b);
        } else if (hasNumA !== hasNumB) {
          cmp = hasNumA ? -1 : 1;
        } else if (isStrict) {
          const titleA =
            (lang === 'hi' ? a.dataset.hindiTitle : a.dataset.gurmukhiTitle) ||
            a.dataset.trackTitle ||
            '';
          const titleB =
            (lang === 'hi' ? b.dataset.hindiTitle : b.dataset.gurmukhiTitle) ||
            b.dataset.trackTitle ||
            '';
          cmp = nativeCollator.compare(titleA, titleB);
        } else {
          const titleA = a.dataset.titleRoman || a.dataset.trackTitle || '';
          const titleB = b.dataset.titleRoman || b.dataset.trackTitle || '';
          cmp = COLLATOR_EN.compare(titleA, titleB);
        }
        return cmp !== 0 ? cmp * dirFactor : (getOrigIndex(a) - getOrigIndex(b)) * dirFactor;
      }

      if (state.sortField === 'last-listened') {
        const tsA = Number(a.dataset.lastListenedTs || 0);
        const tsB = Number(b.dataset.lastListenedTs || 0);
        const safeA = Number.isFinite(tsA) && tsA > 0 ? tsA : 0;
        const safeB = Number.isFinite(tsB) && tsB > 0 ? tsB : 0;
        if (safeA !== safeB) {
          return state.sortDir === 'desc' ? safeB - safeA : safeA - safeB;
        }
        return getOrigIndex(a) - getOrigIndex(b);
      }

      if (state.sortField === 'duration') {
        const durA = getDuration(a);
        const durB = getDuration(b);
        const hasA = durA !== null;
        const hasB = durB !== null;
        if (hasA !== hasB) return hasA ? -1 : 1;
        if (hasA && hasB && durA !== durB) {
          return (durA - durB) * dirFactor;
        }
        return getOrigIndex(a) - getOrigIndex(b);
      }

      return getOrigIndex(a) - getOrigIndex(b);
    });

    const alreadyOrdered = rows.every((row, i) => row === origDomOrder[i]);
    if (!alreadyOrdered) {
      const frag = document.createDocumentFragment();
      for (const row of rows) {
        frag.appendChild(row);
      }
      ul.appendChild(frag);
    }
  });

  syncSortUi(state);
}

export function applyKirtanFilter(): void {
  const input = document.querySelector<HTMLInputElement>('[data-testid="kirtan-filter"]');
  if (!input) return;

  const state = getToolbarState();
  const clearBtn = document.querySelector<HTMLButtonElement>('[data-testid="kirtan-filter-clear"]');
  const resetBtn = document.querySelector<HTMLButtonElement>('[data-testid="kirtan-filters-reset"]');
  const countEl = document.querySelector<HTMLElement>('[data-testid="kirtan-filter-count"]');
  const emptyEl = document.querySelector<HTMLElement>('[data-testid="kirtan-filter-empty"]');
  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="track-row"]'));

  const rawValue = input.value;
  const q = rawValue.trim().normalize('NFC').toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const gurmukhiTokens: string[] = [];
  const devanagariTokens: string[] = [];
  const otherTokens: string[] = [];

  for (const tok of tokens) {
    const isPa = hasGurmukhi(tok);
    const isHi = hasDevanagari(tok);
    if (isPa) gurmukhiTokens.push(tok);
    if (isHi) devanagariTokens.push(tok);
    if (!isPa && !isHi) otherTokens.push(tok);
  }

  const gurmukhiQuery = gurmukhiTokens.join(' ');
  const devanagariQuery = devanagariTokens.join(' ');
  const useFuzzyGurmukhi = gurmukhiQuery.length > 0 && hasFoldableGurmukhi(gurmukhiQuery);
  const useFuzzyDevanagari = devanagariQuery.length > 0 && hasFoldableDevanagari(devanagariQuery);

  const literalTokens = [...otherTokens];
  if (!useFuzzyGurmukhi && gurmukhiTokens.length > 0) {
    literalTokens.push(...gurmukhiTokens);
  }
  if (!useFuzzyDevanagari && devanagariTokens.length > 0) {
    literalTokens.push(...devanagariTokens);
  }

  const starredOnly = Boolean(state?.starredOnly);
  const videoFilter: VideoFilter = state?.video ?? 'all';
  const durFilter: DurationFilter = state?.duration ?? 'all';
  const customMinSec = (state?.customMinMin ?? 0) * 60;
  const sliderMax = state?.sliderMax ?? 120;
  const customMaxMin = state?.customMaxMin ?? sliderMax;
  const customMaxSec = customMaxMin >= sliderMax ? Infinity : customMaxMin * 60;

  let visible = 0;
  for (const row of rows) {
    let match = true;

    if (literalTokens.length > 0) {
      const baseText = (row.dataset.searchText || row.textContent || '')
        .normalize('NFC')
        .toLowerCase();
      const noteText = (row.dataset.savedAnnotation || '').normalize('NFC').toLowerCase();
      const haystack = noteText ? `${baseText} ${noteText}` : baseText;
      const literalOk = literalTokens.every((tok) => haystack.includes(tok));
      const romanFirstOk =
        otherTokens.length > 0 &&
        literalTokens.length === otherTokens.length &&
        matchesRomanFirstLetters(getRowRomanFirstLetters(row), otherTokens);
      match = literalOk || romanFirstOk;
    }
    if (match && useFuzzyGurmukhi) {
      match = matchesGurmukhiQuery(getRowGurmukhiIndex(row), gurmukhiQuery, 'both');
    }
    if (match && useFuzzyDevanagari) {
      match = matchesDevanagariQuery(getRowDevanagariIndex(row), devanagariQuery);
    }

    if (match && starredOnly) {
      const trackId = row.dataset.trackCardId || '';
      if (bookmarksHydrated) {
        match = Boolean(trackId && bookmarkedTrackIds.has(trackId));
      } else {
        const starBtn = row.querySelector<HTMLElement>('[data-testid="bookmark-btn"]');
        const btnStarred = Boolean(
          starBtn &&
            (starBtn.classList.contains('is-bookmarked') ||
              starBtn.getAttribute('aria-pressed') === 'true'),
        );
        match = btnStarred || Boolean(trackId && bookmarkedTrackIds.has(trackId));
      }
    }

    if (match && videoFilter !== 'all') {
      const hasVideo = row.dataset.hasVideo === '1';
      match = videoFilter === 'with-video' ? hasVideo : !hasVideo;
    }

    if (match && durFilter !== 'all') {
      const rawDur = row.dataset.trackDuration;
      const durSec = rawDur ? Number(rawDur) : NaN;
      const hasValidDur = Number.isFinite(durSec) && durSec > 0;
      if (durFilter === 'short') {
        match = hasValidDur && durSec < 2700;
      } else if (durFilter === 'hour') {
        match = hasValidDur && durSec >= 2700 && durSec <= 4200;
      } else if (durFilter === 'full') {
        match = hasValidDur && durSec > 4200;
      } else if (durFilter === 'custom') {
        const isFullRange = customMinSec <= 0 && !Number.isFinite(customMaxSec);
        match = isFullRange
          ? true
          : hasValidDur && durSec >= customMinSec && durSec <= customMaxSec;
      }
    }

    row.hidden = !match;
    if (!match && row.classList.contains('is-expanded')) {
      row.classList.remove('is-expanded');
      row.querySelector<HTMLElement>('.track-row__summary')?.setAttribute('aria-expanded', 'false');
      const details = row.querySelector<HTMLElement>('[data-testid="track-row-details"]');
      if (details) details.hidden = true;
    }
    if (match) visible += 1;
  }

  const activeToolboxCount =
    (starredOnly ? 1 : 0) + (videoFilter !== 'all' ? 1 : 0) + (durFilter !== 'all' ? 1 : 0);
  const hasAnyFilter = tokens.length > 0 || activeToolboxCount > 0;

  const filterToggleBtn = document.querySelector<HTMLButtonElement>(
    '[data-testid="kirtan-filter-toggle"]',
  );
  const filterBadge = document.querySelector<HTMLElement>('[data-testid="kirtan-filter-badge"]');
  const toolboxResetBtn = document.querySelector<HTMLButtonElement>(
    '[data-testid="kirtan-toolbox-reset"]',
  );

  if (filterBadge) {
    filterBadge.textContent = String(activeToolboxCount);
    filterBadge.hidden = activeToolboxCount === 0;
  }

  if (filterToggleBtn) {
    filterToggleBtn.classList.toggle('has-active', activeToolboxCount > 0);
  }

  if (clearBtn) {
    clearBtn.hidden = rawValue.length === 0;
  }

  if (resetBtn) {
    resetBtn.hidden = !hasAnyFilter;
  }

  if (toolboxResetBtn) {
    toolboxResetBtn.hidden = !hasAnyFilter;
  }

  if (countEl) {
    const total = Number(countEl.dataset.total) || rows.length;
    const recEn = countEl.dataset.recordingsEn || 'recordings';
    const recNative = countEl.dataset.recordingsNative || recEn;
    const showingEn = countEl.dataset.showingEn || 'Showing {visible} of {total}';
    const showingNative = countEl.dataset.showingNative || showingEn;

    if (!hasAnyFilter) {
      setDualText(countEl, `${total} ${recEn}`, `${total} ${recNative}`);
    } else {
      setDualText(
        countEl,
        showingEn.replace('{visible}', String(visible)).replace('{total}', String(total)),
        showingNative.replace('{visible}', String(visible)).replace('{total}', String(total)),
      );
    }
  }

  if (emptyEl) {
    emptyEl.hidden = visible > 0;
  }
}

export function initKirtanFilter(): void {
  const input = document.querySelector<HTMLInputElement>('[data-testid="kirtan-filter"]');
  if (!input) return;

  const state = getToolbarState();

  const resetAllFilters = (focusInput = false) => {
    input.value = '';
    inputLastScriptMap.set(input, null);
    if (state) {
      state.starredOnly = false;
      state.video = 'all';
      state.duration = 'all';
      state.customMinMin = 0;
      state.customMaxMin = state.sliderMax;
      syncFilterButtonStates(state);
    }
    applyKirtanFilter();
    if (focusInput) input.focus();
  };

  if (input.dataset.gsFilterBound !== '1') {
    input.dataset.gsFilterBound = '1';

    const clearBtn = document.querySelector<HTMLButtonElement>('[data-testid="kirtan-filter-clear"]');
    const resetBtn = document.querySelector<HTMLButtonElement>('[data-testid="kirtan-filters-reset"]');
    const toolboxResetBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="kirtan-toolbox-reset"]',
    );
    const filterToggleBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="kirtan-filter-toggle"]',
    );
    const filterToolbox = document.querySelector<HTMLElement>(
      '[data-testid="kirtan-filter-toolbox"]',
    );
    const filterToolboxClose = document.querySelector<HTMLButtonElement>(
      '[data-testid="kirtan-filter-toolbox-close"]',
    );
    const emptyClearBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="kirtan-filter-empty-clear"]',
    );
    const starredBtn = document.querySelector<HTMLButtonElement>('[data-testid="filter-starred"]');
    const videoBtns = document.querySelectorAll<HTMLButtonElement>('[data-filter-video]');
    const durationBtns = document.querySelectorAll<HTMLButtonElement>('[data-filter-duration]');
    const minInput = document.querySelector<HTMLInputElement>('[data-testid="filter-dur-min"]');
    const maxInput = document.querySelector<HTMLInputElement>('[data-testid="filter-dur-max"]');

    const setToolboxOpen = (open: boolean, returnFocus = false) => {
      if (!filterToolbox || !filterToggleBtn) return;
      filterToolbox.hidden = !open;
      filterToggleBtn.setAttribute('aria-expanded', String(open));
      if (!open && returnFocus) {
        filterToggleBtn.focus();
      }
    };

    filterToggleBtn?.addEventListener('click', () => {
      if (!filterToolbox) return;
      setToolboxOpen(filterToolbox.hidden, false);
    });

    filterToolboxClose?.addEventListener('click', () => {
      setToolboxOpen(false, true);
    });

    filterToolbox?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setToolboxOpen(false, true);
      }
    });

    const clearTextAndFocus = () => {
      input.value = '';
      inputLastScriptMap.set(input, null);
      applyKirtanFilter();
      if (!isIndicKeyboardOpen()) {
        input.focus();
      }
    };

    let isComposing = false;
    const handleSearchInputChange = () => {
      if (isComposing) return;
      const prevScript = inputLastScriptMap.get(input) ?? null;
      const enforced = enforceSingleScriptValue(input.value, prevScript);
      if (enforced.switched) {
        input.value = enforced.value;
        if (document.activeElement === input) {
          try {
            input.setSelectionRange(enforced.value.length, enforced.value.length);
          } catch {
            // Ignore selection API limitations
          }
        }
      }
      inputLastScriptMap.set(input, enforced.script);
      applyKirtanFilter();
    };

    inputLastScriptMap.set(input, detectSearchScript(input.value));
    input.addEventListener('compositionstart', () => {
      isComposing = true;
    });
    input.addEventListener('compositionend', () => {
      isComposing = false;
      handleSearchInputChange();
    });
    input.addEventListener('input', handleSearchInputChange);
    input.addEventListener('search', handleSearchInputChange);
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (input.value.length > 0) {
          ev.preventDefault();
          clearTextAndFocus();
        } else {
          const kbPanel = document.querySelector<HTMLElement>('[data-testid="gurmukhi-kb-panel"]');
          const kbToggle = document.querySelector<HTMLButtonElement>(
            '[data-testid="gurmukhi-kb-toggle"]',
          );
          const browseBody = document.querySelector<HTMLElement>('[data-testid="kirtan-browse-body"]');
          if (kbPanel && !kbPanel.hidden) {
            ev.preventDefault();
            kbPanel.hidden = true;
            kbToggle?.setAttribute('aria-expanded', 'false');
            browseBody?.classList.remove('is-kb-open');
            syncVirtualKeyboardInputMode(input, false);
          }
        }
      }
    });

    clearBtn?.addEventListener('click', clearTextAndFocus);
    resetBtn?.addEventListener('click', () => resetAllFilters(false));
    toolboxResetBtn?.addEventListener('click', () => resetAllFilters(false));
    emptyClearBtn?.addEventListener('click', () => resetAllFilters(true));

    starredBtn?.addEventListener('click', () => {
      if (!state) return;
      state.starredOnly = !state.starredOnly;
      syncFilterButtonStates(state);
      applyKirtanFilter();
    });

    videoBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!state) return;
        const val = btn.dataset.filterVideo;
        if (val !== 'all' && val !== 'with-video' && val !== 'no-video') return;
        state.video = val;
        syncFilterButtonStates(state);
        applyKirtanFilter();
      });
    });

    durationBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!state) return;
        const val = btn.dataset.filterDuration;
        if (
          val !== 'all' &&
          val !== 'short' &&
          val !== 'hour' &&
          val !== 'full' &&
          val !== 'custom'
        ) {
          return;
        }
        const prev = state.duration;
        state.duration = val;
        if (val === 'custom' && prev !== 'custom') {
          if (prev === 'short') {
            state.customMinMin = 0;
            state.customMaxMin = Math.min(45, state.sliderMax);
          } else if (prev === 'hour') {
            state.customMinMin = Math.min(45, state.sliderMax);
            state.customMaxMin = Math.min(70, state.sliderMax);
          } else if (prev === 'full') {
            state.customMinMin = Math.min(70, state.sliderMax);
            state.customMaxMin = state.sliderMax;
          } else {
            state.customMinMin = 0;
            state.customMaxMin = state.sliderMax;
          }
        }
        syncFilterButtonStates(state);
        applyKirtanFilter();
      });
    });

    minInput?.addEventListener('input', () => {
      if (!state) return;
      const raw = Math.round(Number(minInput.value));
      const clamped = Number.isFinite(raw)
        ? Math.max(0, Math.min(state.customMaxMin, raw))
        : 0;
      state.customMinMin = clamped;
      syncCustomDurationUi(state);
      applyKirtanFilter();
    });

    maxInput?.addEventListener('input', () => {
      if (!state) return;
      const raw = Math.round(Number(maxInput.value));
      const clamped = Number.isFinite(raw)
        ? Math.max(state.customMinMin, Math.min(state.sliderMax, raw))
        : state.sliderMax;
      state.customMaxMin = clamped;
      syncCustomDurationUi(state);
      applyKirtanFilter();
    });
  }

  if (state) {
    syncFilterButtonStates(state);
    syncSortUi(state);
  }

  // Always sync once on page load (handles restored input values after Back navigation)
  applyKirtanFilter();
}

function isIndicKeyboardOpen(): boolean {
  const panel = document.querySelector<HTMLElement>('[data-testid="gurmukhi-kb-panel"]');
  return Boolean(panel && !panel.hidden);
}

function isCoarseTouchPointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  );
}

/**
 * Suppresses the mobile OS virtual keyboard while our on-screen Gurmukhi/Devanagari
 * keyboard is expanded, and restores normal system keyboard behavior when closed.
 */
function syncVirtualKeyboardInputMode(input: HTMLInputElement, open: boolean): void {
  if (open) {
    input.inputMode = 'none';
    input.setAttribute('inputmode', 'none');
    if (isCoarseTouchPointer()) {
      input.readOnly = true;
    }
    if (document.activeElement === input) {
      input.blur();
    }
  } else {
    input.inputMode = 'search';
    input.setAttribute('inputmode', 'search');
    input.readOnly = false;
  }
}

function insertTextAtCursor(input: HTMLInputElement, text: string): void {
  const incomingScript = detectSearchScript(text);
  const existingScript = detectSearchScript(input.value);

  // Disallow mixing scripts: typing a Gurmukhi/Devanagari letter clears any previous different-script text
  if (incomingScript && existingScript && incomingScript !== existingScript) {
    input.value = text;
    inputLastScriptMap.set(input, incomingScript);
    applyKirtanFilter();
    return;
  }

  const val = input.value;
  const isFocused = document.activeElement === input;
  const start = isFocused ? (input.selectionStart ?? val.length) : val.length;
  const end = isFocused ? (input.selectionEnd ?? val.length) : val.length;
  input.value = val.slice(0, start) + text + val.slice(end);
  inputLastScriptMap.set(input, detectSearchScript(input.value));
  const nextPos = start + text.length;
  if (isFocused && !isIndicKeyboardOpen()) {
    try {
      input.setSelectionRange(nextPos, nextPos);
    } catch {
      // Ignore selection API limitations
    }
  }
  applyKirtanFilter();
}

function backspaceAtCursor(input: HTMLInputElement): void {
  const val = input.value;
  const isFocused = document.activeElement === input;
  const start = isFocused ? (input.selectionStart ?? val.length) : val.length;
  const end = isFocused ? (input.selectionEnd ?? val.length) : val.length;

  if (start !== end) {
    input.value = val.slice(0, start) + val.slice(end);
    inputLastScriptMap.set(input, detectSearchScript(input.value));
    if (isFocused && !isIndicKeyboardOpen()) {
      try {
        input.setSelectionRange(start, start);
      } catch {
        // Ignore
      }
    }
    applyKirtanFilter();
    return;
  }

  if (start <= 0) {
    return;
  }

  const prevCode = val.charCodeAt(start - 1);
  const isLowSurrogate = prevCode >= 0xdc00 && prevCode <= 0xdfff && start >= 2;
  const deleteLen = isLowSurrogate ? 2 : 1;
  const nextPos = start - deleteLen;
  input.value = val.slice(0, nextPos) + val.slice(start);
  inputLastScriptMap.set(input, detectSearchScript(input.value));
  if (isFocused && !isIndicKeyboardOpen()) {
    try {
      input.setSelectionRange(nextPos, nextPos);
    } catch {
      // Ignore
    }
  }
  applyKirtanFilter();
}

export function initGurmukhiKeyboard(): void {
  const panel = document.querySelector<HTMLElement>('[data-testid="gurmukhi-kb-panel"]');
  const toggleBtn = document.querySelector<HTMLButtonElement>('[data-testid="gurmukhi-kb-toggle"]');
  const input = document.querySelector<HTMLInputElement>('[data-testid="kirtan-filter"]');
  const browseBody = document.querySelector<HTMLElement>('[data-testid="kirtan-browse-body"]');
  if (!panel || !toggleBtn || !input) return;

  browseBody?.classList.toggle('is-kb-open', !panel.hidden);
  syncVirtualKeyboardInputMode(input, !panel.hidden);

  if (panel.dataset.gsKbBound === '1') return;
  panel.dataset.gsKbBound = '1';

  const setOpen = (open: boolean, focusTarget: 'toggle' | 'none' = 'none') => {
    panel.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
    browseBody?.classList.toggle('is-kb-open', open);
    syncVirtualKeyboardInputMode(input, open);
    if (focusTarget === 'toggle') {
      toggleBtn.focus();
    }
  };

  toggleBtn.addEventListener('click', () => {
    const willOpen = panel.hidden;
    setOpen(willOpen, 'none');
  });

  // Prevent tapping virtual keyboard buttons from moving focus into the text input
  panel.addEventListener('mousedown', (ev) => {
    const target = ev.target as HTMLElement | null;
    if (target?.closest('button')) {
      ev.preventDefault();
    }
  });

  panel.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('button');
    if (!btn) return;

    const char = btn.dataset.kbChar;
    if (typeof char === 'string' && char.length > 0) {
      insertTextAtCursor(input, char);
      return;
    }

    const action = btn.dataset.kbAction;
    if (action === 'space') {
      insertTextAtCursor(input, ' ');
    } else if (action === 'backspace') {
      backspaceAtCursor(input);
    } else if (action === 'clear') {
      input.value = '';
      inputLastScriptMap.set(input, null);
      applyKirtanFilter();
    } else if (action === 'close') {
      setOpen(false, 'toggle');
    }
  });

  panel.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      setOpen(false, 'toggle');
    }
  });
}

export function initTrackListController(): void {
  initKirtanFilter();
  initGurmukhiKeyboard();

  const wraps = document.querySelectorAll<HTMLElement>('[data-testid="track-list-wrap"]');
  if (wraps.length === 0) return;

  bindSortColumnHeaders();
  applyKirtanSort();

  void hydrateBookmarksFilterState();

  wraps.forEach((wrap) => {
    bindExpandableRows(wrap);
    bindDirectDownloadLinks(wrap);
    bindTrackConfirmModal(wrap);
    void hydrateSignedInState(wrap);
  });

  const win = window as Window & {
    __gsTrackListSyncBound?: boolean;
    __gsTrackListUiObserverBound?: boolean;
    __gsTrackConfirmGlobalBound?: boolean;
  };
  if (!win.__gsTrackConfirmGlobalBound) {
    win.__gsTrackConfirmGlobalBound = true;
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      if (activeTrackModal && !activeTrackModal.hidden && !isTrackModalBusy) {
        ev.preventDefault();
        closeTrackConfirmModal(true);
        return;
      }
      const focused = document.activeElement as HTMLElement | null;
      if (focused?.classList.contains('gs-info-tip__trigger')) {
        focused.blur();
      }
    });
    document.addEventListener('astro:before-swap', () => {
      isTrackModalBusy = false;
      closeTrackConfirmModal(false, true);
    });
  }
  if (!win.__gsTrackListSyncBound) {
    win.__gsTrackListSyncBound = true;
    window.addEventListener(USER_DATA_CHANGE_EVENT, (ev) => {
      const section = (ev as CustomEvent<{ section?: string }>).detail?.section;
      if (!section || section === 'bookmarks' || section === 'all') {
        void hydrateBookmarksFilterState();
      }
      if (!section || section === 'history' || section === 'all') {
        document.querySelectorAll<HTMLElement>('[data-testid="track-list-wrap"]').forEach((wrap) => {
          void hydrateSignedInState(wrap);
        });
      }
    });
  }

  if (!win.__gsTrackListUiObserverBound) {
    win.__gsTrackListUiObserverBound = true;
    const observer = new MutationObserver(() => {
      const state = getToolbarState();
      if (!state) return;
      syncSortUi(state);
      if (state.sortField === 'title') {
        applyKirtanSort();
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-ui'],
    });
  }
}
