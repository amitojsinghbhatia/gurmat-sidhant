/**
 * Accessible, View-Transition-safe language tab switcher for the Home Page
 * Introduction (`[data-testid="home-intro"]`) and Kirtan Solan Samagam Intro
 * (`[data-testid="kirtan-intro"]`).
 */

export function initIntroTabs(): void {
  document.querySelectorAll<HTMLElement>('[data-intro-tabs-root]').forEach((root) => {
    if (root.dataset.gsTabsBound === '1') return;
    root.dataset.gsTabsBound = '1';

    const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-intro-tab]'));
    const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-intro-panel]'));
    if (tabs.length === 0 || panels.length === 0) return;

    const activate = (key: string) => {
      for (const tab of tabs) {
        const active = tab.dataset.introTab === key;
        tab.setAttribute('aria-selected', String(active));
        tab.classList.toggle('is-active', active);
        tab.tabIndex = active ? 0 : -1;
      }
      for (const panel of panels) {
        panel.hidden = panel.dataset.introPanel !== key;
      }
    };

    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        const key = tab.dataset.introTab;
        if (key) activate(key);
      });

      tab.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight' && ev.key !== 'Home' && ev.key !== 'End') {
          return;
        }
        ev.preventDefault();
        const idx = tabs.indexOf(tab);
        let nextIdx = idx;
        if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') nextIdx = 0;
        else if (ev.key === 'End') nextIdx = tabs.length - 1;
        const nextTab = tabs[nextIdx];
        if (nextTab?.dataset.introTab) {
          activate(nextTab.dataset.introTab);
          nextTab.focus();
        }
      });
    }
  });
}
