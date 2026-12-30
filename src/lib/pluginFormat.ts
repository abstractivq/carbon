import { tr } from '../i18n';
export type Plugin = {
  format: 'notes-plugin-v1';
  name: string;
  author: string;
  sidebar: boolean;
  skipHome: boolean;
  template: string;
  description?: string;
  code?: string;
};
export function parsePlugin(value: unknown): Plugin {
  if (!value || typeof value !== 'object') throw Error(tr("Ожидается описание плагина"));
  const p = { sidebar: false, skipHome: false, template: '', ...value } as Plugin;
  if (p.format !== 'notes-plugin-v1' || typeof p.name !== 'string' || !p.name.trim() ||
      p.name.length > 60 || typeof p.author !== 'string' || p.author.length > 60 ||
      typeof p.sidebar !== 'boolean' || typeof p.skipHome !== 'boolean' ||
      typeof p.template !== 'string' || p.template.length > 4000 ||
      (p.description !== undefined && (typeof p.description !== 'string' || p.description.length > 300)) ||
      (p.code !== undefined && (typeof p.code !== 'string' || p.code.length > 50000)) ||
      !(p.sidebar || p.skipHome || p.template.trim() || p.code?.trim()) ||
      (p.code && p.template) ||
      Object.keys(p).some(k => !['format','name','author','sidebar','skipHome','template','description','code'].includes(k)))
    throw Error(tr("Неверный формат плагина"));
  return { ...p, name: p.name.trim(), author: p.author.trim(), template: p.template.trim(),
    code: p.code?.trim(), description: p.description?.trim() };
}
