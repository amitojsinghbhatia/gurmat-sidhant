/**
 * Lightweight Contact / Feedback modal controller.
 * - Mobile (coarse pointer or viewport <= 768px): lets the native `mailto:` link open
 *   the device's email app directly with zero friction.
 * - Desktop: opens a clean modal with both "Open Email App" (`mailto:`) and one-click
 *   "Copy Email" (helpful for webmail users without a default desktop mail client).
 */

function isMobileViewportOrTouch(): boolean {
  if (typeof window === 'undefined') return false;
  const isCoarse =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  return isCoarse || window.innerWidth <= 768;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy fallback
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function initFeedbackModal(): void {
  const link = document.querySelector<HTMLAnchorElement>('[data-testid="footer-feedback-link"]');
  const backdrop = document.querySelector<HTMLElement>('[data-testid="feedback-modal"]');
  if (!link || !backdrop) return;

  if (link.dataset.gsFeedbackBound === '1') return;
  link.dataset.gsFeedbackBound = '1';

  const closeBtn = backdrop.querySelector<HTMLButtonElement>('[data-testid="feedback-close-btn"]');
  const copyBtn = backdrop.querySelector<HTMLButtonElement>('[data-testid="feedback-copy-btn"]');
  const email = (link.dataset.contactEmail || '').trim();
  let copyResetTimer: number | null = null;

  const resetCopyBtn = () => {
    if (!copyBtn) return;
    if (copyResetTimer !== null) {
      window.clearTimeout(copyResetTimer);
      copyResetTimer = null;
    }
    copyBtn.classList.remove('is-copied');
    const idleLabel = copyBtn.querySelector<HTMLElement>('[data-feedback-copy-idle]');
    const doneLabel = copyBtn.querySelector<HTMLElement>('[data-feedback-copy-done]');
    if (idleLabel) idleLabel.hidden = false;
    if (doneLabel) doneLabel.hidden = true;
  };

  const closeModal = (restoreFocus = true) => {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    resetCopyBtn();
    if (restoreFocus) {
      link.focus();
    }
  };

  const openModal = () => {
    resetCopyBtn();
    backdrop.hidden = false;
    (copyBtn ?? closeBtn)?.focus();
  };

  link.addEventListener('click', (ev) => {
    if (isMobileViewportOrTouch()) {
      // Allow native mailto: navigation directly on mobile
      return;
    }
    ev.preventDefault();
    openModal();
  });

  closeBtn?.addEventListener('click', () => {
    closeModal(true);
  });

  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) {
      closeModal(true);
    }
  });

  backdrop.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeModal(true);
    }
  });

  copyBtn?.addEventListener('click', async () => {
    if (!email) return;
    const copied = await copyTextToClipboard(email);
    if (!copied) return;
    if (copyResetTimer !== null) {
      window.clearTimeout(copyResetTimer);
    }
    copyBtn.classList.add('is-copied');
    const idleLabel = copyBtn.querySelector<HTMLElement>('[data-feedback-copy-idle]');
    const doneLabel = copyBtn.querySelector<HTMLElement>('[data-feedback-copy-done]');
    if (idleLabel) idleLabel.hidden = true;
    if (doneLabel) doneLabel.hidden = false;
    copyResetTimer = window.setTimeout(() => {
      resetCopyBtn();
    }, 2500);
  });
}
