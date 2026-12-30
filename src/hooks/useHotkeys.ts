import { useEffect } from 'react';
import { match, normalize } from '../lib/hotkeys';
import { prefs, showModal, flushPreferences } from '../stores/preferences';
import { save } from '../stores/boardStore';
export function useHotkeys() {
  useEffect(() => {
    function global(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog')) return;
      const menu = document.querySelector('[role=menu]');
      if (
        menu &&
        ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) &&
        !(e.target as HTMLElement)?.closest?.('input,textarea,select')
      ) {
        const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('button:enabled'));
        if (!items.length) return;
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : e.key === 'ArrowDown'
                ? (i + 1) % items.length
                : (i <= 0 ? items.length : i) - 1;
        e.preventDefault();
        items[next].focus();
        return;
      }
      const action = match(normalize(e), prefs().hotkeys);
      if (action !== 'save' && action !== 'help') return;
      if (
        (e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]') &&
        ((!e.ctrlKey && !e.metaKey) || action === 'help')
      )
        return;
      e.preventDefault();
      if (action === 'save') {
        flushPreferences();
        void save();
      } else showModal('help');
    }
    window.addEventListener('keydown', global);
    return () => window.removeEventListener('keydown', global);
  }, []);
}
