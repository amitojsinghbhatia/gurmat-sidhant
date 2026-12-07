/**
 * Manages Simplified/Strict UI mode (`data-ui`), 8 Themes (`data-theme`),
 * Text size (`data-text-size`), independent Reading Text (`data-body-font`,
 * `data-body-style`) and Gurbani Quote (`data-quote-font`, `data-quote-style`)
 * typography studio preferences, the "Aa" settings popover, and mobile menu sheet.
 * Preserves all `<html>` attributes cleanly across Astro View Transitions.
 */

export type UiMode = 'simple' | 'strict';
export type ThemeName =
  | 'parchment'
  | 'saffron'
  | 'night'
  | 'minimal'
  | 'obsidian'
  | 'heritage'
  | 'gothic'
  | 'cathedral';
export type BodyFontName = 'noto-serif' | 'tiro' | 'mukta' | 'noto-sans' | 'anek';
export type BodyStyleName = 'comfortable' | 'editorial' | 'compact' | 'classic';
export type QuoteFontName = 'noto-serif' | 'tiro' | 'baloo' | 'mukta' | 'noto-sans';
export type QuoteStyleName = 'unboxed' | 'ruled' | 'sanctum' | 'grand';

export const UI_MODE_STORAGE_KEY = 'gs_ui_mode_v1';
export const TEXT_SIZE_STORAGE_KEY = 'gs_text_size_v1';
export const THEME_STORAGE_KEY = 'gs_theme';
export const BODY_FONT_STORAGE_KEY = 'gs_body_font_v1';
export const BODY_STYLE_STORAGE_KEY = 'gs_body_style_v1';
export const QUOTE_FONT_STORAGE_KEY = 'gs_quote_font_v1';
export const QUOTE_STYLE_STORAGE_KEY = 'gs_quote_style_v1';

const VALID_UI_MODES = new Set<UiMode>(['simple', 'strict']);
const VALID_THEMES = new Set<ThemeName>([
  'parchment',
  'saffron',
  'night',
  'minimal',
  'obsidian',
  'heritage',
  'gothic',
  'cathedral',
]);
const VALID_BODY_FONTS = new Set<BodyFontName>(['noto-serif', 'tiro', 'mukta', 'noto-sans', 'anek']);
const VALID_BODY_STYLES = new Set<BodyStyleName>(['comfortable', 'editorial', 'compact', 'classic']);
const VALID_QUOTE_FONTS = new Set<QuoteFontName>(['noto-serif', 'tiro', 'baloo', 'mukta', 'noto-sans']);
const VALID_QUOTE_STYLES = new Set<QuoteStyleName>(['unboxed', 'ruled', 'sanctum', 'grand']);

const MIN_TEXT_SIZE = 0;
const MAX_TEXT_SIZE = 3;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function getUiMode(): UiMode {
  const saved = readStorage(UI_MODE_STORAGE_KEY);
  if (saved && VALID_UI_MODES.has(saved as UiMode)) return saved as UiMode;
  const attr = document.documentElement.getAttribute('data-ui');
  return attr === 'strict' ? 'strict' : 'simple';
}

export function getTextSize(): number {
  const saved = readStorage(TEXT_SIZE_STORAGE_KEY);
  if (saved !== null) {
    const n = parseInt(saved, 10);
    if (Number.isFinite(n) && n >= MIN_TEXT_SIZE && n <= MAX_TEXT_SIZE) return n;
  }
  const attr = parseInt(document.documentElement.getAttribute('data-text-size') || '1', 10);
  return Number.isFinite(attr) && attr >= MIN_TEXT_SIZE && attr <= MAX_TEXT_SIZE ? attr : 1;
}

export function getSavedTheme(): ThemeName {
  const saved = readStorage(THEME_STORAGE_KEY);
  if (saved && VALID_THEMES.has(saved as ThemeName)) return saved as ThemeName;
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr && VALID_THEMES.has(attr as ThemeName)) return attr as ThemeName;
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'night';
  }
  return 'parchment';
}

export function getBodyFont(): BodyFontName {
  const saved = readStorage(BODY_FONT_STORAGE_KEY);
  if (saved && VALID_BODY_FONTS.has(saved as BodyFontName)) return saved as BodyFontName;
  const attr = document.documentElement.getAttribute('data-body-font');
  return attr && VALID_BODY_FONTS.has(attr as BodyFontName) ? (attr as BodyFontName) : 'noto-serif';
}

export function getBodyStyle(): BodyStyleName {
  const saved = readStorage(BODY_STYLE_STORAGE_KEY);
  if (saved && VALID_BODY_STYLES.has(saved as BodyStyleName)) return saved as BodyStyleName;
  const attr = document.documentElement.getAttribute('data-body-style');
  return attr && VALID_BODY_STYLES.has(attr as BodyStyleName) ? (attr as BodyStyleName) : 'comfortable';
}

export function getQuoteFont(): QuoteFontName {
  const saved = readStorage(QUOTE_FONT_STORAGE_KEY);
  if (saved && VALID_QUOTE_FONTS.has(saved as QuoteFontName)) return saved as QuoteFontName;
  const attr = document.documentElement.getAttribute('data-quote-font');
  return attr && VALID_QUOTE_FONTS.has(attr as QuoteFontName) ? (attr as QuoteFontName) : 'noto-serif';
}

export function getQuoteStyle(): QuoteStyleName {
  const saved = readStorage(QUOTE_STYLE_STORAGE_KEY);
  if (saved && VALID_QUOTE_STYLES.has(saved as QuoteStyleName)) return saved as QuoteStyleName;
  const attr = document.documentElement.getAttribute('data-quote-style');
  return attr && VALID_QUOTE_STYLES.has(attr as QuoteStyleName) ? (attr as QuoteStyleName) : 'unboxed';
}

/**
 * Updates `aria-label`, `placeholder`, `title`, and `<option>` labels from
 * `data-label-en` / `data-label-native` (and `data-placeholder-en` / `data-placeholder-native`).
 */
export function syncDualAttributes(mode: UiMode): void {
  const isStrict = mode === 'strict';
  document.querySelectorAll<HTMLElement>('[data-label-en][data-label-native]').forEach((el) => {
    const val = isStrict ? el.dataset.labelNative : el.dataset.labelEn;
    if (!val) return;
    if (el.tagName === 'OPTION') {
      el.textContent = val;
    } else {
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
  writeStorage(UI_MODE_STORAGE_KEY, mode);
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
  writeStorage(THEME_STORAGE_KEY, theme);
  document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((btn) => {
    const active = btn.dataset.themeValue === theme;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('is-active', active);
  });
}

export function applyTextSize(level: number): void {
  const clamped = Math.max(MIN_TEXT_SIZE, Math.min(MAX_TEXT_SIZE, Math.round(level)));
  document.documentElement.setAttribute('data-text-size', String(clamped));
  writeStorage(TEXT_SIZE_STORAGE_KEY, String(clamped));
  const decBtn = document.querySelector<HTMLButtonElement>('[data-testid="text-size-dec"]');
  const incBtn = document.querySelector<HTMLButtonElement>('[data-testid="text-size-inc"]');
  const valEl = document.querySelector<HTMLElement>('[data-testid="text-size-value"]');
  if (decBtn) decBtn.disabled = clamped <= MIN_TEXT_SIZE;
  if (incBtn) incBtn.disabled = clamped >= MAX_TEXT_SIZE;
  if (valEl) {
    const labels = ['90%', '100%', '114%', '128%'];
    valEl.textContent = labels[clamped] || '100%';
  }
}

export function applyBodyFont(font: BodyFontName): void {
  if (!VALID_BODY_FONTS.has(font)) return;
  document.documentElement.setAttribute('data-body-font', font);
  writeStorage(BODY_FONT_STORAGE_KEY, font);
  const sel = document.querySelector<HTMLSelectElement>('[data-testid="body-font-select"]');
  if (sel && sel.value !== font) sel.value = font;
}

export function applyBodyStyle(style: BodyStyleName): void {
  if (!VALID_BODY_STYLES.has(style)) return;
  document.documentElement.setAttribute('data-body-style', style);
  writeStorage(BODY_STYLE_STORAGE_KEY, style);
  const sel = document.querySelector<HTMLSelectElement>('[data-testid="body-style-select"]');
  if (sel && sel.value !== style) sel.value = style;
}

export function applyQuoteFont(font: QuoteFontName): void {
  if (!VALID_QUOTE_FONTS.has(font)) return;
  document.documentElement.setAttribute('data-quote-font', font);
  writeStorage(QUOTE_FONT_STORAGE_KEY, font);
  const sel = document.querySelector<HTMLSelectElement>('[data-testid="quote-font-select"]');
  if (sel && sel.value !== font) sel.value = font;
}

export function applyQuoteStyle(style: QuoteStyleName): void {
  if (!VALID_QUOTE_STYLES.has(style)) return;
  document.documentElement.setAttribute('data-quote-style', style);
  writeStorage(QUOTE_STYLE_STORAGE_KEY, style);
  const sel = document.querySelector<HTMLSelectElement>('[data-testid="quote-style-select"]');
  if (sel && sel.value !== style) sel.value = style;
}

export function resetReadingPreferences(): void {
  applyTheme('parchment');
  applyTextSize(1);
  applyBodyFont('noto-serif');
  applyBodyStyle('comfortable');
  applyQuoteFont('noto-serif');
  applyQuoteStyle('unboxed');
}

declare global {
  interface Window {
    __gsPrefsGlobalBound?: boolean;
  }
}

export function initPreferencesUi(): void {
  applyUiMode(getUiMode());
  applyTheme(getSavedTheme());
  applyTextSize(getTextSize());
  applyBodyFont(getBodyFont());
  applyBodyStyle(getBodyStyle());
  applyQuoteFont(getQuoteFont());
  applyQuoteStyle(getQuoteStyle());

  // Bind UI mode buttons
  document.querySelectorAll<HTMLButtonElement>('[data-ui-mode-value]').forEach((btn) => {
    if (btn.dataset.gsPrefBound === '1') return;
    btn.dataset.gsPrefBound = '1';
    btn.addEventListener('click', () => {
      const next = btn.dataset.uiModeValue as UiMode;
      if (next) applyUiMode(next);
    });
  });

  // Bind Theme swatch buttons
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

  // Bind Reading Text & Gurbani Quote Typography Studio selects
  const bodyFontSel = document.querySelector<HTMLSelectElement>('[data-testid="body-font-select"]');
  if (bodyFontSel && bodyFontSel.dataset.gsPrefBound !== '1') {
    bodyFontSel.dataset.gsPrefBound = '1';
    bodyFontSel.addEventListener('change', () => applyBodyFont(bodyFontSel.value as BodyFontName));
  }

  const bodyStyleSel = document.querySelector<HTMLSelectElement>('[data-testid="body-style-select"]');
  if (bodyStyleSel && bodyStyleSel.dataset.gsPrefBound !== '1') {
    bodyStyleSel.dataset.gsPrefBound = '1';
    bodyStyleSel.addEventListener('change', () => applyBodyStyle(bodyStyleSel.value as BodyStyleName));
  }

  const quoteFontSel = document.querySelector<HTMLSelectElement>('[data-testid="quote-font-select"]');
  if (quoteFontSel && quoteFontSel.dataset.gsPrefBound !== '1') {
    quoteFontSel.dataset.gsPrefBound = '1';
    quoteFontSel.addEventListener('change', () => applyQuoteFont(quoteFontSel.value as QuoteFontName));
  }

  const quoteStyleSel = document.querySelector<HTMLSelectElement>('[data-testid="quote-style-select"]');
  if (quoteStyleSel && quoteStyleSel.dataset.gsPrefBound !== '1') {
    quoteStyleSel.dataset.gsPrefBound = '1';
    quoteStyleSel.addEventListener('change', () => applyQuoteStyle(quoteStyleSel.value as QuoteStyleName));
  }

  // Bind Reset Defaults button
  const resetBtn = document.querySelector<HTMLButtonElement>('[data-testid="settings-reset-btn"]');
  if (resetBtn && resetBtn.dataset.gsPrefBound !== '1') {
    resetBtn.dataset.gsPrefBound = '1';
    resetBtn.addEventListener('click', () => resetReadingPreferences());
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

    // Preserve all html preference attributes across Astro View Transitions without flash
    document.addEventListener('astro:before-swap', (event: Event) => {
      const swapEvent = event as CustomEvent & { newDocument?: Document };
      const docEl = swapEvent.newDocument?.documentElement;
      if (!docEl) return;
      docEl.setAttribute('data-theme', getSavedTheme());
      docEl.setAttribute('data-ui', getUiMode());
      docEl.setAttribute('data-text-size', String(getTextSize()));
      docEl.setAttribute('data-body-font', getBodyFont());
      docEl.setAttribute('data-body-style', getBodyStyle());
      docEl.setAttribute('data-quote-font', getQuoteFont());
      docEl.setAttribute('data-quote-style', getQuoteStyle());
    });
  }
}
