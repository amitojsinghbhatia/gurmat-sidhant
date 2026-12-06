/**
 * Manages Simplified/Strict UI mode (`data-ui`), Theme (`data-theme`),
 * Text size (`data-text-size`), the "Aa" settings popover, and mobile navigation sheet.
 * Preserves all three `<html>` attributes cleanly across Astro View Transitions.
 */

export type UiMode = 'simple' | 'strict';
export type ThemeName = 'parchment' | 'saffron' | 'night';

export const UI_MODE_STORAGE_KEY = 'gs_ui_mode_v1';
export const TEXT_SIZE_STORAGE_KEY = 'gs_text_size_v1';
export const THEME_STORAGE_KEY = 'gs_theme';

const VALID_UI_MODES = new Set<UiMode>(['simple', 'strict']);
const VALID_THEMES = new Set<ThemeName>(['parchment', 'saffron', 'night']);
const MIN_TEXT_SIZE = 0;
const MAX_TEXT_SIZE = 3;

export function getUiMode(): UiMode {
  try {
    const saved = localStorage.getItem(UI_MODE_STORAGE_KEY);
    if (saved && VALID_UI_MODES.has(saved as UiMode)) return saved as UiMode;
  } catch {
    // Ignore
  }
  const attr = document.documentElement.getAttribute('data-ui');
  return attr === 'strict' ? 'strict' : 'simple';
}

export function getTextSize(): number {
  try {
    const saved = localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
    if (saved !== null) {
      const n = parseInt(saved, 10);
      if (Number.isFinite(n) && n >= MIN_TEXT_SIZE && n <= MAX_TEXT_SIZE) return n;
    }
  } catch {
    // Ignore
  }
  const attr = parseInt(document.documentElement.getAttribute('data-text-size') || '1', 10);
  return Number.isFinite(attr) && attr >= MIN_TEXT_SIZE && attr <= MAX_TEXT_SIZE ? attr : 1;
}

export function getSavedTheme(): ThemeName {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && VALID_THEMES.has(saved as ThemeName)) return saved as ThemeName;
  } catch {
    // Ignore
  }
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr && VALID_THEMES.has(attr as ThemeName)) return attr as ThemeName;
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'night';
  }
  return 'parchment';
}

/**
 * Updates `aria-label`, `placeholder`, and `title` attributes from
 * `data-label-en` / `data-label-native` (and `data-placeholder-en` / `data-placeholder-native`).
 */
export function syncDualAttributes(mode: UiMode): void {
  const isStrict = mode === 'strict';
  document.querySelectorAll<HTMLElement>('[data-label-en][data-label-native]').forEach((el) => {
    const val = isStrict ? el.dataset.labelNative : el.dataset.labelEn;
    if (val) {
      el.setAttribute('aria-label', val);
      if (el.hasAttribute('title')) el.setAttribute('title', val);
    }
  });
  document
    .querySelectorAll<HTMLInputElement>('[data-placeholder-en][data-placeholder-native]')
    .forEach((input) => {
      const val = isStrict ? input.dataset.placeholderNative : input.dataset.placeholderEn;
      if (val) input.setAttribute('placeholder', val);
    });
}

export function applyUiMode(mode: UiMode): void {
  if (!VALID_UI_MODES.has(mode)) return;
  document.documentElement.setAttribute('data-ui', mode);
  try {
    localStorage.setItem(UI_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore
  }
  syncDualAttributes(mode);
  document.querySelectorAll<HTMLButtonElement>('[data-ui-mode-value]').forEach((btn) => {
    const active = btn.dataset.uiModeValue === mode;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('is-active', active);
  });
}

export function applyTheme(theme: ThemeName): void {
  if (!VALID_THEMES.has(theme)) return;
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore
  }
  document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((btn) => {
    const active = btn.dataset.themeValue === theme;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('is-active', active);
  });
}

export function applyTextSize(level: number): void {
  const clamped = Math.max(MIN_TEXT_SIZE, Math.min(MAX_TEXT_SIZE, Math.round(level)));
  document.documentElement.setAttribute('data-text-size', String(clamped));
  try {
    localStorage.setItem(TEXT_SIZE_STORAGE_KEY, String(clamped));
  } catch {
    // Ignore
  }
  const decBtn = document.querySelector<HTMLButtonElement>('[data-testid="text-size-dec"]');
  const incBtn = document.querySelector<HTMLButtonElement>('[data-testid="text-size-inc"]');
  const valEl = document.querySelector<HTMLElement>('[data-testid="text-size-value"]');
  if (decBtn) decBtn.disabled = clamped <= MIN_TEXT_SIZE;
  if (incBtn) incBtn.disabled = clamped >= MAX_TEXT_SIZE;
  if (valEl) {
    const labels = ['92%', '100%', '112%', '125%'];
    valEl.textContent = labels[clamped] || '100%';
  }
}

declare global {
  interface Window {
    __gsPrefsGlobalBound?: boolean;
  }
}

export function initPreferencesUi(): void {
  const mode = getUiMode();
  const theme = getSavedTheme();
  const textSize = getTextSize();

  applyUiMode(mode);
  applyTheme(theme);
  applyTextSize(textSize);

  // Bind UI mode buttons
  document.querySelectorAll<HTMLButtonElement>('[data-ui-mode-value]').forEach((btn) => {
    if (btn.dataset.gsPrefBound === '1') return;
    btn.dataset.gsPrefBound = '1';
    btn.addEventListener('click', () => {
      const next = btn.dataset.uiModeValue as UiMode;
      if (next) applyUiMode(next);
    });
  });

  // Bind Theme buttons
  document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((btn) => {
    if (btn.dataset.gsPrefBound === '1') return;
    btn.dataset.gsPrefBound = '1';
    btn.addEventListener('click', () => {
      const next = btn.dataset.themeValue as ThemeName;
      if (next) applyTheme(next);
    });
  });

  // Bind Text size buttons
  const decBtn = document.querySelector<HTMLButtonElement>('[data-testid="text-size-dec"]');
  const incBtn = document.querySelector<HTMLButtonElement>('[data-testid="text-size-inc"]');
  if (decBtn && decBtn.dataset.gsPrefBound !== '1') {
    decBtn.dataset.gsPrefBound = '1';
    decBtn.addEventListener('click', () => applyTextSize(getTextSize() - 1));
  }
  if (incBtn && incBtn.dataset.gsPrefBound !== '1') {
    incBtn.dataset.gsPrefBound = '1';
    incBtn.addEventListener('click', () => applyTextSize(getTextSize() + 1));
  }

  // Bind "Aa" Settings Popover
  const trigger = document.querySelector<HTMLButtonElement>('[data-testid="settings-popover-btn"]');
  const popover = document.querySelector<HTMLElement>('[data-testid="settings-popover"]');
  if (trigger && popover && trigger.dataset.gsPopoverBound !== '1') {
    trigger.dataset.gsPopoverBound = '1';
    const setOpen = (open: boolean) => {
      popover.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      if (!open) trigger.focus();
    };
    trigger.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = popover.hidden;
      popover.hidden = !willOpen;
      trigger.setAttribute('aria-expanded', String(willOpen));
    });
    popover.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setOpen(false);
      }
    });
  }

  // Bind Mobile Menu Sheet
  const menuBtn = document.querySelector<HTMLButtonElement>('[data-testid="mobile-menu-btn"]');
  const menuSheet = document.querySelector<HTMLElement>('[data-testid="mobile-menu-sheet"]');
  const menuClose = document.querySelector<HTMLButtonElement>('[data-testid="mobile-menu-close"]');
  if (menuBtn && menuSheet && menuBtn.dataset.gsMenuBound !== '1') {
    menuBtn.dataset.gsMenuBound = '1';
    const closeMenu = () => {
      menuSheet.hidden = true;
      menuBtn.setAttribute('aria-expanded', 'false');
    };
    menuBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = menuSheet.hidden;
      menuSheet.hidden = !willOpen;
      menuBtn.setAttribute('aria-expanded', String(willOpen));
    });
    menuClose?.addEventListener('click', () => {
      closeMenu();
      menuBtn.focus();
    });
    menuSheet.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });
    menuSheet.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        closeMenu();
        menuBtn.focus();
      }
    });
  }

  // Register global listeners once
  if (!window.__gsPrefsGlobalBound) {
    window.__gsPrefsGlobalBound = true;

    // Close open popovers/menus on outside click or Escape
    document.addEventListener('click', (ev) => {
      const target = ev.target as Node | null;
      const pop = document.querySelector<HTMLElement>('[data-testid="settings-popover"]');
      const btn = document.querySelector<HTMLButtonElement>('[data-testid="settings-popover-btn"]');
      if (pop && !pop.hidden && target && !pop.contains(target) && btn && !btn.contains(target)) {
        pop.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      const pop = document.querySelector<HTMLElement>('[data-testid="settings-popover"]');
      const btn = document.querySelector<HTMLButtonElement>('[data-testid="settings-popover-btn"]');
      if (pop && !pop.hidden) {
        pop.hidden = true;
        btn?.setAttribute('aria-expanded', 'false');
        btn?.focus();
      }
    });

    // Preserve html attributes across Astro View Transitions without flash
    document.addEventListener('astro:before-swap', (event: Event) => {
      const swapEvent = event as CustomEvent & { newDocument?: Document };
      const docEl = swapEvent.newDocument?.documentElement;
      if (!docEl) return;
      docEl.setAttribute('data-theme', getSavedTheme());
      docEl.setAttribute('data-ui', getUiMode());
      docEl.setAttribute('data-text-size', String(getTextSize()));
    });
  }
}
