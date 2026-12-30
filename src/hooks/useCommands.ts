import { tr } from '../i18n';
import { useRef, useLayoutEffect } from 'react';
import { screenToWorld } from '../canvas/canvas-geometry';
import { normalize, match, actions, type Action } from '../lib/hotkeys';
import { prefs } from '../stores/preferences';
import type { Editor } from './useEditor';
export function useCommands(ed: Editor, hold: (hand: boolean) => void) {
  const handCode = useRef('');
  useLayoutEffect(() => {
    const typing = (e: Event) =>
      document.querySelector('dialog') ||
      (e.target instanceof Element &&
        e.target.closest('input:not([type=range]):not([type=color]),textarea,[contenteditable]'));

    async function readClipboard() {
      try {
        const data = await navigator.clipboard.read();
        for (const entry of data) {
          const image = entry.types.find((t) => t.startsWith('image/'));
          if (image) {
            const blob = await entry.getType(image);
            void ed.attachments.add({
              files: [new File([blob], tr("Вставка.") + image.split('/')[1], { type: image })],
            });
            return;
          }
        }
        ed.paste(await navigator.clipboard.readText());
      } catch {
        if (ed.canPaste) ed.paste();
        else ed.toast(tr("Нет доступа к буферу обмена"));
      }
    }
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || document.querySelector('dialog')) return;
      if (e.key === ' ' && e.target instanceof Element && e.target.closest('button, a')) return;
      const keys = prefs().hotkeys;
      const code = normalize(e),
        action = match(code, keys);
      const caret = e.target instanceof HTMLElement && e.target.hasAttribute('data-caret');
      const mod = e.ctrlKey || e.metaKey;
      if (action === 'exit' && (!typing(e) || e.key === 'Escape')) {
        e.preventDefault();
        if (ed.menu || ed.context) ed.close();
        else if (typing(e)) (e.target as HTMLElement).blur();
        else if (ed.tool !== 'cursor') ed.activate('cursor');
        else if (ed.field) ed.edit();
        else ed.choose([]);
        return;
      }
      if (action === 'find' && (mod || !typing(e))) {
        e.preventDefault();
        const field = document.querySelector<HTMLInputElement>('.hc-find input');
        if (field) { field.focus(); field.select(); }
        else ed.open('search');
        return;
      }
      if (action === 'link' && (!typing(e) || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        if (!e.repeat) ed.requestLink();
        return;
      }
      if (caret) {
        if (!mod && action !== 'pan') return;
      } else if (typing(e)) return;
      if (ed.tool === 'text' && !mod && !e.altKey && e.key.length === 1 && action !== 'pan') {
        e.preventDefault();
        const pos = ed.pointer.current ?? { x: innerWidth / 2, y: innerHeight / 2 };
        ed.write(e.key, screenToWorld(pos.x, pos.y, ed.b.camera));
        return;
      }
      if (!action) {
        if ((code === 'mod+c' || code === 'mod+v') && !caret) e.preventDefault();
        return;
      }
      if ((action === 'copy' || action === 'paste') && code === actions[action][2]) return;
      const handlers: Partial<Record<Action, () => void>> = {
        pan: () => {
          handCode.current = e.code;
          hold(true);
        },
        graph: () => ed.open('graph'),
        note: () => ed.add(),
        checklist: () => ed.add(true),
        upload: () => ed.attachments.pick(),
        text: () => ed.activate(ed.tool === 'text' ? 'cursor' : 'text'),
        cursor: () => ed.activate('cursor'),
        marker: () => ed.activate('marker'),
        pen: () => ed.activate('pen'),
        pencil: () => ed.activate('pencil'),
        eraser: () => ed.activate('eraser'),
        panel: () => ed.expand(!ed.panel),
        select: () => ed.choose(ed.b.cards.map((c) => c.id)),
        duplicate: () => ed.insert(ed.selected, undefined, true),
        undo: () => ed.travel(),
        redo: () => ed.travel(true),
        pin: () => ed.toggle('pinned'),
        lock: () => ed.toggle('locked'),
        fold: () => ed.toggle('collapsed'),
        remove: () => ed.remove(),
        copy: () => ed.copy(),
        paste: () => void readClipboard(),
        resetZoom: () => ed.zoom(1),
        fit: () => ed.zoom(0),
        zoomIn: () => ed.zoom(ed.b.camera.zoom * 1.25),
        zoomOut: () => ed.zoom(ed.b.camera.zoom * 0.8),
      };
      if (handlers[action]) {
        e.preventDefault();
        if (caret) (e.target as HTMLElement).blur();
        if (!e.repeat) handlers[action]();
      }
    }
    function up(e: KeyboardEvent) {
      if (e.code === handCode.current) blur();
    }
    function blur() {
      handCode.current = '';
      hold(false);
    }
    function copy(e: ClipboardEvent) {
      if (!typing(e)) ed.copy(e);
    }
    function paste(e: ClipboardEvent) {
      if (
        e.clipboardData?.files.length &&
        (!typing(e) || (e.target instanceof HTMLElement && e.target.hasAttribute('data-caret')))
      ) {
        e.preventDefault();
        if (e.target instanceof HTMLElement) e.target.blur();
        void ed.attachments.add({ files: Array.from(e.clipboardData.files) });
        return;
      }
      if (e.target instanceof HTMLElement && e.target.hasAttribute('data-caret')) {
        if (!e.clipboardData?.getData('text/plain').startsWith('{"hcCards"')) return;
        e.target.blur();
      } else if (typing(e)) return;
      e.preventDefault();
      ed.paste(e.clipboardData?.getData('text/plain') || undefined);
    }
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('copy', copy);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('copy', copy);
      window.removeEventListener('paste', paste);
    };
  });
}
