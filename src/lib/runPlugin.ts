import { language, localError, tr } from '../i18n';
import type { Editor } from '../hooks/useEditor';
import type { Plugin } from './pluginFormat';

type Output = { note?: string; items?: string[]; message?: string; error?: string };
export function evaluatePlugin(code: string, board?: object) {
  return new Promise<Output>((resolve, reject) => {
    const worker = new Worker(new URL('./plugin.worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => finish({ error: tr("Время выполнения плагина истекло") }), 5000);
    function finish(output: Output) {
      clearTimeout(timer);
      worker.terminate();
      if (output.error) reject(new Error(localError(output.error)));
      else resolve(output);
    }
    worker.onmessage = e => finish(e.data);
    worker.onerror = () => finish({ error: tr("Не удалось загрузить среду плагинов") });
    worker.postMessage({ code, board, check: !board });
  });
}

export async function runPlugin(plugin: Plugin, ed: Editor) {
  if (!plugin.code) return ed.add(false, undefined, plugin.template
    .replaceAll(/{{(дата|date)}}/g, new Date().toLocaleDateString(language)).replaceAll(/{{(доска|board)}}/g, () => ed.b.title));
  try {
    const result = await evaluatePlugin(plugin.code, {
      title: ed.b.title,
      selected: ed.selected.slice(0, 100).map(c => ({
        type: c.type, x: c.x, y: c.y,
        title: c.type === 'text' || c.type === 'checklist' ? c.title.slice(0, 200) : '',
        text: (c.type === 'text' ? c.text : c.type === 'checklist' ? c.items.map(i => i.text).join('\n') : '').slice(0, 4000),
      })),
    });
    if (location.hash !== '#/board/' + ed.b.id) return;
    if (result.note) ed.add(false, undefined, result.note);
    if (result.items) ed.add(true, undefined, '', result.items);
    if (result.message) ed.toast(result.message);
  } catch (e) { ed.toast((e as Error).message); }
}
