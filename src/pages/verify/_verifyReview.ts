/**
 * Zero-backend localStorage review state & UI controller for temporary
 * `/verify` and `/verify/[lang]/[chapter]` Gurbani verification pages.
 *
 * Strictly isolated inside `src/pages/verify/` for single-folder teardown.
 */

export const REVIEW_STORAGE_KEY = 'gs_gurbani_review_v1';

export type DecisionStatus = 'approved' | 'rejected';

export interface ReviewDecision {
  status?: DecisionStatus;
  customText?: string;
  note?: string;
  updatedAt: string;
}

export interface ReviewStateV1 {
  schemaVersion: 1;
  reviewer: string;
  decisions: Record<string, ReviewDecision>;
}

export interface ReviewSummaryCounts {
  total: number;
  reviewed: number;
  approved: number;
  customEdited: number;
  rejected: number;
  unreviewed: number;
}

export interface ReviewExportPayload extends ReviewStateV1 {
  exportedAt: string;
  totalProposals: number;
  summary: ReviewSummaryCounts;
}

function createEmptyState(): ReviewStateV1 {
  return {
    schemaVersion: 1,
    reviewer: '',
    decisions: {},
  };
}

export function loadReviewState(): ReviewStateV1 {
  try {
    const raw = localStorage.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<ReviewStateV1>;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) {
      return createEmptyState();
    }
    const decisions: Record<string, ReviewDecision> = {};
    if (parsed.decisions && typeof parsed.decisions === 'object') {
      for (const [id, entry] of Object.entries(parsed.decisions)) {
        if (!entry || typeof entry !== 'object') continue;
        const clean: ReviewDecision = {
          updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
        };
        if (entry.status === 'approved' || entry.status === 'rejected') {
          clean.status = entry.status;
        }
        if (typeof entry.customText === 'string' && entry.customText.trim()) {
          clean.customText = entry.customText;
        }
        if (typeof entry.note === 'string' && entry.note.trim()) {
          clean.note = entry.note;
        }
        if (clean.status || clean.customText || clean.note) {
          decisions[id] = clean;
        }
      }
    }
    return {
      schemaVersion: 1,
      reviewer: typeof parsed.reviewer === 'string' ? parsed.reviewer : '',
      decisions,
    };
  } catch {
    return createEmptyState();
  }
}

export function saveReviewState(state: ReviewStateV1): void {
  try {
    localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function setReviewerName(name: string): ReviewStateV1 {
  const state = loadReviewState();
  state.reviewer = name;
  saveReviewState(state);
  return state;
}

export function setDecision(id: string, status: DecisionStatus | null): ReviewStateV1 {
  const state = loadReviewState();
  const prev = state.decisions[id];
  if (!status) {
    if (prev && (prev.customText || prev.note)) {
      const next: ReviewDecision = { updatedAt: new Date().toISOString() };
      if (prev.note) next.note = prev.note;
      if (prev.customText) next.customText = prev.customText;
      state.decisions[id] = next;
    } else {
      delete state.decisions[id];
    }
  } else {
    state.decisions[id] = {
      ...(prev ?? {}),
      status,
      updatedAt: new Date().toISOString(),
    };
  }
  saveReviewState(state);
  return state;
}

export function setCustomText(
  id: string,
  customText: string,
  defaultProposed: string,
): ReviewStateV1 {
  const state = loadReviewState();
  const prev = state.decisions[id];
  const normCustom = customText.replace(/\r\n/g, '\n').trim();
  const normDefault = defaultProposed.replace(/\r\n/g, '\n').trim();

  if (normCustom && normCustom !== normDefault) {
    state.decisions[id] = {
      ...(prev ?? {}),
      status: 'approved',
      customText: customText.replace(/\r\n/g, '\n'),
      updatedAt: new Date().toISOString(),
    };
  } else if (prev) {
    const next: ReviewDecision = { updatedAt: new Date().toISOString() };
    if (prev.status) next.status = prev.status;
    if (prev.note) next.note = prev.note;
    if (next.status || next.note) {
      state.decisions[id] = next;
    } else {
      delete state.decisions[id];
    }
  }
  saveReviewState(state);
  return state;
}

export function setNote(id: string, note: string): ReviewStateV1 {
  const state = loadReviewState();
  const prev = state.decisions[id];
  const trimmed = note.trim();
  if (trimmed) {
    state.decisions[id] = {
      ...(prev ?? {}),
      note: trimmed,
      updatedAt: new Date().toISOString(),
    };
  } else if (prev) {
    const next: ReviewDecision = { updatedAt: new Date().toISOString() };
    if (prev.status) next.status = prev.status;
    if (prev.customText) next.customText = prev.customText;
    if (next.status || next.customText) {
      state.decisions[id] = next;
    } else {
      delete state.decisions[id];
    }
  }
  saveReviewState(state);
  return state;
}

export function approveMany(ids: string[]): ReviewStateV1 {
  const state = loadReviewState();
  const now = new Date().toISOString();
  for (const id of ids) {
    const prev = state.decisions[id];
    state.decisions[id] = {
      ...(prev ?? {}),
      status: 'approved',
      updatedAt: now,
    };
  }
  saveReviewState(state);
  return state;
}

export function clearMany(ids: string[]): ReviewStateV1 {
  const state = loadReviewState();
  for (const id of ids) {
    delete state.decisions[id];
  }
  saveReviewState(state);
  return state;
}

export function resetAll(): ReviewStateV1 {
  const empty = createEmptyState();
  saveReviewState(empty);
  return empty;
}

export function computeSummary(
  state: ReviewStateV1,
  totalItems: number,
  subsetIds?: string[],
): ReviewSummaryCounts {
  const entries = subsetIds
    ? subsetIds.map((id) => state.decisions[id]).filter((d): d is ReviewDecision => Boolean(d))
    : Object.values(state.decisions);

  let approved = 0;
  let rejected = 0;
  let customEdited = 0;

  for (const d of entries) {
    if (d.status === 'approved') {
      approved += 1;
      if (d.customText && d.customText.trim()) {
        customEdited += 1;
      }
    } else if (d.status === 'rejected') {
      rejected += 1;
    }
  }

  const total = subsetIds ? subsetIds.length : totalItems;
  const reviewed = approved + rejected;
  const unreviewed = Math.max(0, total - reviewed);

  return {
    total,
    reviewed,
    approved,
    customEdited,
    rejected,
    unreviewed,
  };
}

export function exportJson(totalItems: number): ReviewExportPayload {
  const state = loadReviewState();
  const summary = computeSummary(state, totalItems);
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    reviewer: state.reviewer.trim(),
    totalProposals: totalItems,
    summary,
    decisions: state.decisions,
  };
}

export function buildExportFilename(reviewer: string): string {
  const slug = reviewer
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const dateStr = new Date().toISOString().slice(0, 10);
  return `gurmat-sidhant-review-${slug || 'reviewer'}-${dateStr}.json`;
}

export function buildTextSummary(totalItems: number): string {
  const payload = exportJson(totalItems);
  const { summary } = payload;
  const lines: string[] = [
    'Gurmat Sidhant — Gurbani Verification Review Summary',
    `Reviewer: ${payload.reviewer || '(not specified)'}`,
    `Date: ${payload.exportedAt.slice(0, 10)}`,
    `Progress: ${summary.reviewed} / ${summary.total} reviewed (${summary.approved} approved, ${summary.customEdited} custom edited, ${summary.rejected} rejected, ${summary.unreviewed} unreviewed)`,
  ];

  const rejectedIds: string[] = [];
  const customIds: string[] = [];
  const notedIds: string[] = [];

  for (const [id, d] of Object.entries(payload.decisions).sort(([a], [b]) => a.localeCompare(b))) {
    if (d.status === 'rejected') {
      rejectedIds.push(d.note ? `${id} (${d.note})` : id);
    }
    if (d.customText) {
      customIds.push(`${id}: ${d.customText.replace(/\n+/g, ' / ')}`);
    }
    if (d.note && d.status !== 'rejected') {
      notedIds.push(`${id}: ${d.note}`);
    }
  }

  if (rejectedIds.length > 0) {
    lines.push('', `Rejected (${rejectedIds.length}):`, ...rejectedIds.map((s) => `  - ${s}`));
  }
  if (customIds.length > 0) {
    lines.push('', `Custom Edits (${customIds.length}):`, ...customIds.map((s) => `  - ${s}`));
  }
  if (notedIds.length > 0) {
    lines.push('', `Notes (${notedIds.length}):`, ...notedIds.map((s) => `  - ${s}`));
  }

  return lines.join('\n');
}

export function importJson(raw: string): { ok: true; state: ReviewStateV1 } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<ReviewExportPayload>;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) {
      return { ok: false, error: 'Unsupported file format (expected schemaVersion: 1).' };
    }
    if (!parsed.decisions || typeof parsed.decisions !== 'object') {
      return { ok: false, error: 'Missing decisions object in JSON file.' };
    }
    const next: ReviewStateV1 = {
      schemaVersion: 1,
      reviewer: typeof parsed.reviewer === 'string' ? parsed.reviewer : '',
      decisions: {},
    };
    for (const [id, entry] of Object.entries(parsed.decisions)) {
      if (!entry || typeof entry !== 'object') continue;
      const clean: ReviewDecision = {
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
      };
      if (entry.status === 'approved' || entry.status === 'rejected') {
        clean.status = entry.status;
      }
      if (typeof entry.customText === 'string' && entry.customText.trim()) {
        clean.customText = entry.customText;
      }
      if (typeof entry.note === 'string' && entry.note.trim()) {
        clean.note = entry.note;
      }
      if (clean.status || clean.customText || clean.note) {
        next.decisions[id] = clean;
      }
    }
    saveReviewState(next);
    return { ok: true, state: next };
  } catch {
    return { ok: false, error: 'Could not parse JSON file.' };
  }
}

/**
 * Unified DOM controller for both `/verify` and `/verify/[lang]/[chapter]`.
 * Idempotent across Astro View Transitions (`astro:page-load`).
 */
export function initVerifyReviewPage(): void {
  const shell = document.querySelector<HTMLElement>('[data-testid="verify-page"]');
  if (!shell || shell.dataset.gsReviewBound === '1') return;
  shell.dataset.gsReviewBound = '1';

  const cards = Array.from(shell.querySelectorAll<HTMLElement>('[data-testid="verify-card"]'));
  const totalProposals = Number(shell.dataset.totalProposals || cards.length || 0);
  const isChapterPage = shell.dataset.verifyScope === 'chapter';
  const pageIds = cards.map((c) => c.dataset.id || '').filter(Boolean);

  // Filter elements
  const countEl = shell.querySelector<HTMLElement>('[data-testid="verify-count"]');
  const emptyEl = shell.querySelector<HTMLElement>('[data-testid="verify-empty"]');
  const langBtns = Array.from(shell.querySelectorAll<HTMLButtonElement>('[data-filter-lang]'));
  const bucketBtns = Array.from(shell.querySelectorAll<HTMLButtonElement>('[data-filter-bucket]'));
  const statusBtns = Array.from(shell.querySelectorAll<HTMLButtonElement>('[data-filter-status]'));
  const chapterSelect = shell.querySelector<HTMLSelectElement>(
    '[data-testid="verify-filter-chapter"]',
  );
  const searchInput = shell.querySelector<HTMLInputElement>('[data-testid="verify-search"]');

  // Bulk & sticky dock elements
  const approveAllBtn = shell.querySelector<HTMLButtonElement>('[data-testid="verify-approve-all"]');
  const clearShownBtn = shell.querySelector<HTMLButtonElement>('[data-testid="verify-clear-shown"]');
  const resetBtn = shell.querySelector<HTMLButtonElement>('[data-testid="verify-reset-btn"]');
  const reviewerInput = shell.querySelector<HTMLInputElement>('[data-testid="verify-reviewer-name"]');
  const progressText = shell.querySelector<HTMLElement>('[data-testid="verify-progress"]');
  const progressFill = shell.querySelector<HTMLElement>('[data-verify-progress-fill]');
  const completeBtn = shell.querySelector<HTMLButtonElement>('[data-testid="verify-complete-btn"]');

  // Dialogs
  const completeDialog = shell.querySelector<HTMLDialogElement>(
    '[data-testid="verify-complete-dialog"]',
  );
  const exportJsonBtn = shell.querySelector<HTMLButtonElement>('[data-testid="verify-export-json"]');
  const copySummaryBtn = shell.querySelector<HTMLButtonElement>(
    '[data-testid="verify-copy-summary"]',
  );
  const copyFeedbackEl = shell.querySelector<HTMLElement>('[data-verify-copy-feedback]');
  const importInput = shell.querySelector<HTMLInputElement>('[data-testid="verify-import-json"]');
  const importFeedbackEl = shell.querySelector<HTMLElement>('[data-verify-import-feedback]');
  const completeCloseBtns = Array.from(
    shell.querySelectorAll<HTMLButtonElement>('[data-verify-complete-close]'),
  );

  const resetDialog = shell.querySelector<HTMLDialogElement>('[data-testid="verify-reset-dialog"]');
  const resetCancelBtn = shell.querySelector<HTMLButtonElement>(
    '[data-testid="verify-reset-cancel"]',
  );
  const resetConfirmBtn = shell.querySelector<HTMLButtonElement>(
    '[data-testid="verify-reset-confirm"]',
  );

  // Preserve original rendered proposed HTML per card so custom edits can revert cleanly
  const defaultProposedHtml = new Map<string, string>();
  for (const card of cards) {
    const id = card.dataset.id || '';
    const proposedTextEl = card.querySelector<HTMLElement>('[data-testid="verify-proposed"] .verify-text');
    if (id && proposedTextEl) {
      defaultProposedHtml.set(id, proposedTextEl.innerHTML);
    }
  }

  let activeLang = 'all';
  let activeBucket = 'all';
  let activeStatus = 'all';
  let activeChapter = 'all';
  let query = '';

  const applyFilters = (preserveFocusedCard = false) => {
    let visible = 0;
    const activeEl = document.activeElement;
    for (const card of cards) {
      const decision = card.dataset.decision || 'unreviewed';
      const matchLang = activeLang === 'all' || card.dataset.lang === activeLang;
      const matchBucket = activeBucket === 'all' || card.dataset.bucket === activeBucket;
      const matchChapter = activeChapter === 'all' || card.dataset.chapter === activeChapter;
      const matchStatus = activeStatus === 'all' || decision === activeStatus;
      const haystack = card.dataset.search || '';
      const matchQuery = !query || haystack.includes(query);
      const isFocusedInput =
        preserveFocusedCard &&
        activeEl instanceof HTMLElement &&
        (activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'INPUT') &&
        card.contains(activeEl);
      const show = (matchLang && matchBucket && matchChapter && matchStatus && matchQuery) || isFocusedInput;
      card.hidden = !show;
      if (show) visible += 1;
    }
    if (countEl) countEl.textContent = `Showing ${visible} of ${cards.length}`;
    if (emptyEl) emptyEl.hidden = visible > 0;
  };

  const syncCardUi = (card: HTMLElement, state: ReviewStateV1) => {
    const id = card.dataset.id || '';
    const decision = state.decisions[id];
    const status = decision?.status ?? '';

    if (status) {
      card.dataset.decision = status;
    } else {
      delete card.dataset.decision;
    }

    const approveBtn = card.querySelector<HTMLButtonElement>('[data-testid="verify-approve-btn"]');
    const rejectBtn = card.querySelector<HTMLButtonElement>('[data-testid="verify-reject-btn"]');
    if (approveBtn) {
      const isApproved = status === 'approved';
      approveBtn.setAttribute('aria-pressed', String(isApproved));
      approveBtn.classList.toggle('is-active', isApproved);
    }
    if (rejectBtn) {
      const isRejected = status === 'rejected';
      rejectBtn.setAttribute('aria-pressed', String(isRejected));
      rejectBtn.classList.toggle('is-active', isRejected);
    }

    const customBadge = card.querySelector<HTMLElement>('[data-testid="verify-custom-badge"]');
    const textarea = card.querySelector<HTMLTextAreaElement>('[data-testid="verify-custom-textarea"]');
    const noteInput = card.querySelector<HTMLInputElement>('[data-testid="verify-note-input"]');
    const proposedTextEl = card.querySelector<HTMLElement>(
      '[data-testid="verify-proposed"] .verify-text',
    );
    const defaultProposed = card.dataset.proposed || '';

    const hasCustom = Boolean(decision?.customText && decision.customText.trim());
    if (customBadge) customBadge.hidden = !hasCustom;

    if (textarea && document.activeElement !== textarea) {
      textarea.value = decision?.customText ?? defaultProposed;
    }
    if (noteInput && document.activeElement !== noteInput) {
      noteInput.value = decision?.note ?? '';
    }
    if (proposedTextEl) {
      if (hasCustom && decision?.customText) {
        proposedTextEl.textContent = decision.customText;
      } else {
        const origHtml = defaultProposedHtml.get(id);
        if (origHtml !== undefined) proposedTextEl.innerHTML = origHtml;
      }
    }
  };

  const syncDialogSummary = (state: ReviewStateV1) => {
    if (!completeDialog) return;
    const overall = computeSummary(state, totalProposals);
    const setStat = (key: string, val: number) => {
      const el = completeDialog.querySelector<HTMLElement>(`[data-summary-stat="${key}"]`);
      if (el) el.textContent = String(val);
    };
    setStat('approved', overall.approved);
    setStat('customEdited', overall.customEdited);
    setStat('rejected', overall.rejected);
    setStat('unreviewed', overall.unreviewed);
  };

  const syncAllUi = (state: ReviewStateV1, preserveFocusedCard = false) => {
    for (const card of cards) {
      syncCardUi(card, state);
    }

    if (reviewerInput && document.activeElement !== reviewerInput) {
      reviewerInput.value = state.reviewer;
    }

    const overall = computeSummary(state, totalProposals);
    const pct = overall.total > 0 ? Math.round((overall.reviewed / overall.total) * 100) : 0;
    if (progressFill) {
      progressFill.style.width = `${pct}%`;
    }
    if (progressText) {
      if (isChapterPage) {
        const ch = computeSummary(state, cards.length, pageIds);
        progressText.textContent = `This chapter: ${ch.reviewed} / ${ch.total} · Overall: ${overall.reviewed} / ${overall.total} reviewed · ${overall.approved} approved · ${overall.rejected} rejected`;
      } else {
        progressText.textContent = `${overall.reviewed} / ${overall.total} reviewed · ${overall.approved} approved · ${overall.rejected} rejected`;
      }
    }

    syncDialogSummary(state);
    applyFilters(preserveFocusedCard);
  };

  // Bind card controls
  for (const card of cards) {
    const id = card.dataset.id || '';
    if (!id) continue;
    const defaultProposed = card.dataset.proposed || '';

    const approveBtn = card.querySelector<HTMLButtonElement>('[data-testid="verify-approve-btn"]');
    const rejectBtn = card.querySelector<HTMLButtonElement>('[data-testid="verify-reject-btn"]');
    const textarea = card.querySelector<HTMLTextAreaElement>('[data-testid="verify-custom-textarea"]');
    const noteInput = card.querySelector<HTMLInputElement>('[data-testid="verify-note-input"]');
    const saveEditBtn = card.querySelector<HTMLButtonElement>('[data-verify-save-edit]');
    const revertEditBtn = card.querySelector<HTMLButtonElement>('[data-verify-revert-edit]');

    approveBtn?.addEventListener('click', () => {
      const current = loadReviewState().decisions[id]?.status;
      const next = setDecision(id, current === 'approved' ? null : 'approved');
      syncAllUi(next);
    });

    rejectBtn?.addEventListener('click', () => {
      const current = loadReviewState().decisions[id]?.status;
      const next = setDecision(id, current === 'rejected' ? null : 'rejected');
      syncAllUi(next);
    });

    const handleCustomChange = () => {
      if (!textarea) return;
      const next = setCustomText(id, textarea.value, defaultProposed);
      syncAllUi(next, true);
    };
    textarea?.addEventListener('input', handleCustomChange);
    textarea?.addEventListener('change', handleCustomChange);

    const handleNoteChange = () => {
      if (!noteInput) return;
      const next = setNote(id, noteInput.value);
      syncAllUi(next, true);
    };
    noteInput?.addEventListener('input', handleNoteChange);
    noteInput?.addEventListener('change', handleNoteChange);

    saveEditBtn?.addEventListener('click', () => {
      if (textarea) setCustomText(id, textarea.value, defaultProposed);
      if (noteInput) setNote(id, noteInput.value);
      syncAllUi(loadReviewState());
    });

    revertEditBtn?.addEventListener('click', () => {
      if (textarea) textarea.value = defaultProposed;
      const next = setCustomText(id, defaultProposed, defaultProposed);
      syncAllUi(next);
    });
  }

  // Bind filter pills & inputs
  for (const btn of langBtns) {
    btn.addEventListener('click', () => {
      activeLang = btn.dataset.filterLang || 'all';
      for (const b of langBtns) {
        const active = b === btn;
        b.setAttribute('aria-pressed', String(active));
        b.classList.toggle('is-active', active);
      }
      applyFilters();
    });
  }

  for (const btn of bucketBtns) {
    btn.addEventListener('click', () => {
      activeBucket = btn.dataset.filterBucket || 'all';
      for (const b of bucketBtns) {
        const active = b === btn;
        b.setAttribute('aria-pressed', String(active));
        b.classList.toggle('is-active', active);
      }
      applyFilters();
    });
  }

  for (const btn of statusBtns) {
    btn.addEventListener('click', () => {
      activeStatus = btn.dataset.filterStatus || 'all';
      for (const b of statusBtns) {
        const active = b === btn;
        b.setAttribute('aria-pressed', String(active));
        b.classList.toggle('is-active', active);
      }
      applyFilters();
    });
  }

  chapterSelect?.addEventListener('change', () => {
    activeChapter = chapterSelect.value || 'all';
    applyFilters();
  });

  searchInput?.addEventListener('input', () => {
    query = searchInput.value.trim().toLowerCase();
    applyFilters();
  });

  // Bulk actions (only act on currently visible cards)
  approveAllBtn?.addEventListener('click', () => {
    const visibleIds = cards
      .filter((c) => !c.hidden)
      .map((c) => c.dataset.id || '')
      .filter(Boolean);
    if (visibleIds.length === 0) return;
    const next = approveMany(visibleIds);
    syncAllUi(next);
  });

  clearShownBtn?.addEventListener('click', () => {
    const visibleIds = cards
      .filter((c) => !c.hidden)
      .map((c) => c.dataset.id || '')
      .filter(Boolean);
    if (visibleIds.length === 0) return;
    const next = clearMany(visibleIds);
    syncAllUi(next);
  });

  // Reviewer name
  reviewerInput?.addEventListener('input', () => {
    setReviewerName(reviewerInput.value);
  });

  // Complete Review dialog
  completeBtn?.addEventListener('click', () => {
    const state = loadReviewState();
    syncDialogSummary(state);
    if (copyFeedbackEl) copyFeedbackEl.textContent = '';
    if (importFeedbackEl) importFeedbackEl.textContent = '';
    if (completeDialog && !completeDialog.open) {
      completeDialog.showModal();
    }
  });

  for (const closeBtn of completeCloseBtns) {
    closeBtn.addEventListener('click', () => {
      completeDialog?.close();
    });
  }

  exportJsonBtn?.addEventListener('click', () => {
    const payload = exportJson(totalProposals);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildExportFilename(payload.reviewer);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (copyFeedbackEl) copyFeedbackEl.textContent = `Downloaded ${a.download}`;
  });

  copySummaryBtn?.addEventListener('click', async () => {
    const text = buildTextSummary(totalProposals);
    try {
      await navigator.clipboard.writeText(text);
      if (copyFeedbackEl) copyFeedbackEl.textContent = 'Summary copied to clipboard.';
    } catch {
      if (copyFeedbackEl) copyFeedbackEl.textContent = 'Clipboard unavailable — use Download JSON.';
    }
  });

  importInput?.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importJson(text);
    if (res.ok) {
      syncAllUi(res.state);
      if (importFeedbackEl) {
        importFeedbackEl.textContent = `Loaded ${Object.keys(res.state.decisions).length} saved decisions.`;
      }
    } else if (importFeedbackEl) {
      importFeedbackEl.textContent = res.error;
    }
    importInput.value = '';
  });

  // Reset Confirmation dialog
  resetBtn?.addEventListener('click', () => {
    if (resetDialog && !resetDialog.open) {
      resetDialog.showModal();
    }
  });

  resetCancelBtn?.addEventListener('click', () => {
    resetDialog?.close();
  });

  resetConfirmBtn?.addEventListener('click', () => {
    const empty = resetAll();
    syncAllUi(empty);
    resetDialog?.close();
  });

  // Hydrate initial state from localStorage
  syncAllUi(loadReviewState());
}
