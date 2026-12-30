import { tr } from '../i18n';
import { create } from 'zustand';
import { notify } from './guides';

import { parsePlugin, type Plugin } from '../lib/pluginFormat';
export { parsePlugin, type Plugin };
type Installed = Plugin & { enabled: boolean };
const storage = 'hc:plugins:v1';

function read(): Installed[] {
  try {
    const data = JSON.parse(localStorage.getItem(storage) || '[]');
    return data.map(({ enabled, ...p }: Installed) => ({ ...parsePlugin(p), enabled: enabled === true }));
  } catch { return []; }
}
export const usePlugins = create<{ list: Installed[] }>(() => ({ list: read() }));
export function savePlugins(list: Installed[]) {
  try {
    localStorage.setItem(storage, JSON.stringify(list));
    usePlugins.setState({ list });
    return true;
  } catch {
    notify(tr("Не удалось сохранить плагины. Проверь свободное место."));
    return false;
  }
}
export function useSkipHome() {
  return usePlugins(s => s.list.some(p => p.enabled && p.skipHome));
}
