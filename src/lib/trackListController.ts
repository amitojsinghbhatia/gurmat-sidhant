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
  extractDevanagariIndex,
  extractGurmukhiIndex,
  hasDevanagari,
  hasFoldableDevanagari,
  hasFoldableGurmukhi,
  hasGurmukhi,
  matchesDevanagariQuery,
  matchesGurmukhiQuery,
  type GurmukhiSearchIndex,
} from './gurmukhiSearch';
import {
  getRecordingUserStates,
  isUserSignedIn,
  markTrackListened,
  saveTrackAnnotation,
  unmarkTrackListened,
  USER_DATA_CHANGE_EVENT,
  type RecordingHistoryItem,
} from './userActions';

const rowGurmukhiCache = new WeakMap<HTMLElement, { key: string; index: GurmukhiSearchIndex }>();
const rowDevanagariCache = new WeakMap<HTMLElement, { key: string; index: GurmukhiSearchIndex }>();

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
  listenedEn: string;
  listenedNative: string;
  notListenedEn: string;
  notListenedNative: string;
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
    addNoteEn: ds.addNoteEn || 'Add Annotation',
    addNoteNative: ds.addNoteNative || 'Add Annotation',
    editNoteEn: ds.editNoteEn || 'Edit Annotation',
    editNoteNative: ds.editNoteNative || 'Edit Annotation',
    listenedEn: ds.listenedEn || 'Listened',
    listenedNative: ds.listenedNative || 'Listened',
    notListenedEn: ds.notListenedEn || 'Not listened yet',
    notListenedNative: ds.notListenedNative || 'Not listened yet',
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

function applyRowUserState(
  row: HTMLElement,
  state: RecordingHistoryItem | undefined,
  labels: TrackListLabels,
): void {
  const lastListenedEl = row.querySelector<HTMLElement>('[data-testid="track-last-listened"]');
  const annotationPreviewEl = row.querySelector<HTMLElement>(
    '[data-testid="track-annotation-preview"]',
  );
  const statusEl = row.querySelector<HTMLElement>('[data-track-listened-status]');
  const unmarkBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-unmark-listened-btn"]',
  );
  const addNoteBtn = row.querySelector<HTMLButtonElement>(
    '[data-testid="track-add-annotation-btn"]',
  );
  const fullNoteEl = row.querySelector<HTMLElement>('[data-testid="track-annotation-full"]');

  const isListened = Boolean(state?.listened && typeof state.lastListenedAt === 'number');
  if (lastListenedEl) {
    lastListenedEl.classList.toggle('is-listened', isListened);
    if (isListened && typeof state?.lastListenedAt === 'number') {
      const rel = formatRelativeDayLabels(state.lastListenedAt, labels);
      setDualText(lastListenedEl, `✓ ${rel.en}`, `✓ ${rel.native}`);
      lastListenedEl.title = new Date(state.lastListenedAt).toLocaleString();
    } else {
      lastListenedEl.textContent = '—';
      lastListenedEl.removeAttribute('title');
    }
  }

  if (statusEl) {
    if (isListened && typeof state?.lastListenedAt === 'number') {
      const rel = formatRelativeDayLabels(state.lastListenedAt, labels);
      setDualText(
        statusEl,
        `✓ ${labels.listenedEn} · ${rel.en}`,
        `✓ ${labels.listenedNative} · ${rel.native}`,
      );
    } else {
      setDualText(statusEl, labels.notListenedEn, labels.notListenedNative);
    }
  }

  if (unmarkBtn) {
    unmarkBtn.hidden = !isListened;
  }

  const note = (state?.annotation || '').trim();
  row.dataset.savedAnnotation = note;

  if (annotationPreviewEl) {
    if (note) {
      const singleLine = note.replace(/\s+/g, ' ').trim();
      annotationPreviewEl.textContent =
        singleLine.length > 120 ? `${singleLine.slice(0, 117)}…` : singleLine;
      annotationPreviewEl.title = note;
    } else {
      annotationPreviewEl.textContent = '—';
      annotationPreviewEl.removeAttribute('title');
    }
  }

  if (fullNoteEl) {
    fullNoteEl.textContent = note;
    fullNoteEl.hidden = !note;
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
          if (otherDetails) otherDetails.hidden = true;
          if (otherEditor) otherEditor.hidden = true;
          other.classList.remove('is-expanded');
          otherSummary?.setAttribute('aria-expanded', 'false');
        });
      }
      details.hidden = !willExpand;
      row.classList.toggle('is-expanded', willExpand);
      summary.setAttribute('aria-expanded', String(willExpand));
      if (!willExpand) {
        const editor = row.querySelector<HTMLElement>('[data-testid="track-annotation-editor"]');
        if (editor) editor.hidden = true;
      }
      const afterTop = summary.getBoundingClientRect().top;
      const deltaY = afterTop - beforeTop;
      if (Math.abs(deltaY) > 0.5) {
        window.scrollBy({ top: deltaY, left: 0, behavior: 'instant' });
      }
    };

    // Prevent right-side action clicks from bubbling into summary row expansion
    summary
      .querySelectorAll<HTMLElement>('.track-row__actions a, .track-row__actions button')
      .forEach((ctrl) => {
        ctrl.addEventListener('click', (ev) => {
          ev.stopPropagation();
        });
      });

    summary.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select')) return;
      toggleRow();
    });

    summary.addEventListener('keydown', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('a, button, input, textarea, select')) return;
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
        const res = await fetch(url);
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

function bindSignedInRowControls(wrap: HTMLElement, labels: TrackListLabels): void {
  const rows = wrap.querySelectorAll<HTMLElement>('[data-testid="track-row"]');
  rows.forEach((row) => {
    const panel = row.querySelector<HTMLElement>('[data-testid="track-user-panel"]');
    if (!panel || panel.dataset.gsUserPanelBound === '1') return;
    panel.dataset.gsUserPanelBound = '1';

    const markBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-mark-listened-btn"]',
    );
    const unmarkBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-unmark-listened-btn"]',
    );
    const addNoteBtn = panel.querySelector<HTMLButtonElement>(
      '[data-testid="track-add-annotation-btn"]',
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

    markBtn?.addEventListener('click', async () => {
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      markBtn.disabled = true;
      try {
        const updated = await markTrackListened(meta);
        applyRowUserState(row, updated, labels);
      } finally {
        markBtn.disabled = false;
      }
    });

    unmarkBtn?.addEventListener('click', async () => {
      const meta = readRowMeta(row, wrap);
      if (!meta.id) return;
      unmarkBtn.disabled = true;
      try {
        const updated = await unmarkTrackListened(meta.id);
        applyRowUserState(row, updated ?? undefined, labels);
      } finally {
        unmarkBtn.disabled = false;
      }
    });

    addNoteBtn?.addEventListener('click', () => {
      if (!editor || !textarea) return;
      textarea.value = row.dataset.savedAnnotation || '';
      const mode = document.documentElement.getAttribute('data-ui') === 'strict' ? 'strict' : 'simple';
      const ph = mode === 'strict' ? textarea.dataset.placeholderNative : textarea.dataset.placeholderEn;
      if (ph) textarea.placeholder = ph;
      editor.hidden = false;
      textarea.focus();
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
      } finally {
        saveBtn.disabled = false;
      }
    });
  });
}

const inflightHydrations = new WeakSet<HTMLElement>();

async function hydrateSignedInState(wrap: HTMLElement): Promise<void> {
  if (inflightHydrations.has(wrap)) return;
  inflightHydrations.add(wrap);

  try {
    const header = wrap.querySelector<HTMLElement>('.track-list-header');
    const userCols = wrap.querySelectorAll<HTMLElement>('.track-row__user-cols');
    const userPanels = wrap.querySelectorAll<HTMLElement>('[data-testid="track-user-panel"]');

    const signedIn = await isUserSignedIn();
    if (!signedIn) {
      wrap.classList.remove('is-signed-in');
      if (header) {
        header.hidden = true;
        header.setAttribute('aria-hidden', 'true');
      }
      userCols.forEach((el) => {
        el.hidden = true;
      });
      userPanels.forEach((el) => {
        el.hidden = true;
      });
      return;
    }

    const labels = readWrapLabels(wrap);
    wrap.classList.add('is-signed-in');
    if (header) {
      header.hidden = false;
      header.removeAttribute('aria-hidden');
    }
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
      applyRowUserState(row, id ? states.get(id) : undefined, labels);
    });

    // Re-apply active filter if user has typed a query so newly hydrated annotations match live
    const filterInput = document.querySelector<HTMLInputElement>('[data-testid="kirtan-filter"]');
    if (filterInput && filterInput.value.trim().length > 0) {
      applyKirtanFilter();
    }
  } finally {
    inflightHydrations.delete(wrap);
  }
}

export function applyKirtanFilter(): void {
  const input = document.querySelector<HTMLInputElement>('[data-testid="kirtan-filter"]');
  if (!input) return;

  const clearBtn = document.querySelector<HTMLButtonElement>('[data-testid="kirtan-filter-clear"]');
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

  let visible = 0;
  for (const row of rows) {
    let match = true;
    if (literalTokens.length > 0) {
      const baseText = (row.dataset.searchText || row.textContent || '')
        .normalize('NFC')
        .toLowerCase();
      const noteText = (row.dataset.savedAnnotation || '').normalize('NFC').toLowerCase();
      const haystack = noteText ? `${baseText} ${noteText}` : baseText;
      match = literalTokens.every((tok) => haystack.includes(tok));
    }
    if (match && useFuzzyGurmukhi) {
      match = matchesGurmukhiQuery(getRowGurmukhiIndex(row), gurmukhiQuery, 'both');
    }
    if (match && useFuzzyDevanagari) {
      match = matchesDevanagariQuery(getRowDevanagariIndex(row), devanagariQuery);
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

  if (clearBtn) {
    clearBtn.hidden = rawValue.length === 0;
  }

  if (countEl) {
    const total = Number(countEl.dataset.total) || rows.length;
    const recEn = countEl.dataset.recordingsEn || 'recordings';
    const recNative = countEl.dataset.recordingsNative || recEn;
    const showingEn = countEl.dataset.showingEn || 'Showing {visible} of {total}';
    const showingNative = countEl.dataset.showingNative || showingEn;

    if (tokens.length === 0) {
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

  if (input.dataset.gsFilterBound !== '1') {
    input.dataset.gsFilterBound = '1';

    const clearBtn = document.querySelector<HTMLButtonElement>('[data-testid="kirtan-filter-clear"]');
    const emptyClearBtn = document.querySelector<HTMLButtonElement>(
      '[data-testid="kirtan-filter-empty-clear"]',
    );

    const clearAndFocus = () => {
      input.value = '';
      applyKirtanFilter();
      input.focus();
    };

    input.addEventListener('input', applyKirtanFilter);
    input.addEventListener('search', applyKirtanFilter);
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        if (input.value.length > 0) {
          ev.preventDefault();
          clearAndFocus();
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
          }
        }
      }
    });

    clearBtn?.addEventListener('click', clearAndFocus);
    emptyClearBtn?.addEventListener('click', clearAndFocus);
  }

  // Always sync once on page load (handles restored input values after Back navigation)
  applyKirtanFilter();
}

function insertTextAtCursor(input: HTMLInputElement, text: string): void {
  const val = input.value;
  const start = input.selectionStart ?? val.length;
  const end = input.selectionEnd ?? val.length;
  input.value = val.slice(0, start) + text + val.slice(end);
  const nextPos = start + text.length;
  input.focus();
  try {
    input.setSelectionRange(nextPos, nextPos);
  } catch {
    // Ignore selection API limitations
  }
  applyKirtanFilter();
}

function backspaceAtCursor(input: HTMLInputElement): void {
  const val = input.value;
  const start = input.selectionStart ?? val.length;
  const end = input.selectionEnd ?? val.length;

  if (start !== end) {
    input.value = val.slice(0, start) + val.slice(end);
    input.focus();
    try {
      input.setSelectionRange(start, start);
    } catch {
      // Ignore
    }
    applyKirtanFilter();
    return;
  }

  if (start <= 0) {
    input.focus();
    return;
  }

  const prevCode = val.charCodeAt(start - 1);
  const isLowSurrogate = prevCode >= 0xdc00 && prevCode <= 0xdfff && start >= 2;
  const deleteLen = isLowSurrogate ? 2 : 1;
  const nextPos = start - deleteLen;
  input.value = val.slice(0, nextPos) + val.slice(start);
  input.focus();
  try {
    input.setSelectionRange(nextPos, nextPos);
  } catch {
    // Ignore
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

  if (panel.dataset.gsKbBound === '1') return;
  panel.dataset.gsKbBound = '1';

  const setOpen = (open: boolean, focusTarget: 'input' | 'toggle' | 'none' = 'none') => {
    panel.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
    browseBody?.classList.toggle('is-kb-open', open);
    if (focusTarget === 'input') {
      input.focus();
    } else if (focusTarget === 'toggle') {
      toggleBtn.focus();
    }
  };

  toggleBtn.addEventListener('click', () => {
    const willOpen = panel.hidden;
    setOpen(willOpen, willOpen ? 'input' : 'none');
  });

  // Keep focus & caret intact in the filter input when clicking keyboard buttons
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
      applyKirtanFilter();
      input.focus();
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

  wraps.forEach((wrap) => {
    bindExpandableRows(wrap);
    bindDirectDownloadLinks(wrap);
    void hydrateSignedInState(wrap);
  });

  const win = window as Window & { __gsTrackListSyncBound?: boolean };
  if (!win.__gsTrackListSyncBound) {
    win.__gsTrackListSyncBound = true;
    window.addEventListener(USER_DATA_CHANGE_EVENT, (ev) => {
      const detail = (ev as CustomEvent<{ section?: string }>).detail;
      if (detail?.section && detail.section !== 'history' && detail.section !== 'all') return;
      document.querySelectorAll<HTMLElement>('[data-testid="track-list-wrap"]').forEach((wrap) => {
        void hydrateSignedInState(wrap);
      });
    });
  }
}
