import { localError, tr } from '../i18n';
import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Download, RefreshCw, Search, Upload, Trash2 } from 'lucide-react';
import { Dialog, Icon } from '../components/UI';
import { parsePlugin, savePlugins, usePlugins, type Plugin } from '../stores/plugins';
import { evaluatePlugin } from '../lib/runPlugin';
import { notify } from '../stores/guides';

type Listing = Pick<Plugin, 'name' | 'author' | 'description'> & { id: string; mine: boolean };
async function api(id = '', method = 'GET', plugin?: Plugin) {
  const res = await fetch('/api/plugins/' + id, {
    method, headers: { 'Content-Type': 'application/json', 'X-Notes-Market': '1' },
    body: plugin ? JSON.stringify(plugin) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw Error(localError(result));
  return result;
}
function download(p: Plugin) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(p)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = p.name + '.plugin.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Plugins() {
  const list = usePlugins(s => s.list);
  const [installed, tab] = useState(false);
  const [market, setMarket] = useState<Listing[]>();
  const [failure, fail] = useState(false);
  const [query, search] = useState('');
  const [draft, set] = useState<Plugin>();
  const [publish, publishing] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const known = (name: string) => list.some(p => p.name.toLowerCase() === name.toLowerCase());
  const matches = (p: Pick<Plugin, 'name' | 'author' | 'description'>) =>
    [p.name, p.author, p.description].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const close = () => { if (!busy) set(undefined); };
  async function refresh() {
    fail(false);
    try { setMarket(await api()); } catch { fail(true); }
  }
  useEffect(() => { void refresh(); }, []);
  function preview(p: Plugin, share = false) {
    publishing(share);
    warn('');
    set(p);
  }
  async function load(f: File) {
    try {
      if (f.size > 65536) throw Error();
      const text = await f.text();
      preview(parsePlugin(/\.js$/i.test(f.name)
        ? { format: 'notes-plugin-v1', name: f.name.slice(0, -3), author: tr("Аноним"), code: text }
        : JSON.parse(text)), publish);
    } catch { notify(tr("Нужен корректный файл .js или .plugin.json размером до 64 КБ")); }
  }
  async function submit() {
    if (!draft || busy) return;
    wait(true);
    try {
      const p = parsePlugin(draft);
      if (p.code) await evaluatePlugin(p.code);
      if (publish) {
        await api('', 'POST', p);
        search('');
        tab(false);
        await refresh();
        notify(tr("Плагин опубликован"));
      } else {
        if (known(p.name)) throw Error(tr("Плагин с таким именем уже установлен"));
        if (!savePlugins([...list, { ...p, enabled: true }])) throw Error(tr("Недостаточно места"));
        notify(tr("Плагин установлен"));
      }
      set(undefined);
    } catch (e) { warn(e instanceof Error ? e.message : tr("Не удалось обработать файл")); }
    finally { wait(false); }
  }
  const visible = (installed ? list : market ?? []).filter(matches);
  return <main className="hc-home">
    <section className="extensions">
      <a href="#/"><ArrowLeft /> {tr("Назад")}</a>
      <div className="ext-head">
        <h1>{tr("Плагины")}</h1>
        <input hidden ref={file} type="file" accept=".json,.js" onChange={e => {
          const picked = e.target.files?.[0];
          if (picked) void load(picked);
          e.target.value = '';
        }} />
        <button onClick={() => { publishing(false); file.current?.click(); }}>{tr("Из файла")}</button>
        <button className="hc-primary" onClick={() => { publishing(true); file.current?.click(); }}>
          <Upload /> {tr("Опубликовать")}
        </button>
      </div>
      <div className="ext-tabs">
        <button aria-pressed={!installed} onClick={() => { tab(false); search(''); void refresh(); }}>{tr("Маркет")}</button>
        <button aria-pressed={installed} onClick={() => { tab(true); search(''); }}>{tr("Установленные (")}{list.length})</button>
        {!installed && <Icon title={tr("Обновить каталог")} onClick={refresh}><RefreshCw /></Icon>}
      </div>
      <label className="ext-search"><Search /><input placeholder={tr("Поиск по названию или автору")} value={query} onChange={e => search(e.target.value)} /></label>
      {!installed && failure ? <p role="alert">{tr("Маркет недоступен. Проверь подключение к серверу.")}</p>
        : !installed && !market ? <p>{tr("Загрузка…")}</p>
        : !visible.length && <p>{query ? tr("Ничего не найдено") : installed ? tr("Нет установленных плагинов") : tr("В этом маркете пока нет публикаций")}</p>}
      {!installed && market?.filter(matches).map(p => <div className="ext-row" key={p.id}>
        <div><strong>{p.name}</strong><p>{p.author}{p.mine && (" " + tr("· Ваша публикация"))}</p>{p.description && <p>{p.description}</p>}</div>
        {p.mine && <Icon title={tr("Снять с публикации")} onClick={async () => {
          if (!confirm(tr("Удалить «") + p.name + tr("» из маркета? Установленные копии останутся."))) return;
          try { await api(p.id, 'DELETE'); await refresh(); } catch { notify(tr("Не удалось снять публикацию")); }
        }}><Trash2 /></Icon>}
        <button onClick={async () => {
          try { preview(parsePlugin(await api(p.id))); } catch { notify(tr("Не удалось открыть плагин")); }
        }}>{known(p.name) ? tr("Подробнее") : tr("Установить")}</button>
      </div>)}
      {installed && list.filter(matches).map(({ enabled, ...p }) => <div className="ext-row" key={p.name}>
        <div><strong>{p.name}</strong><p>{p.author}</p></div>
        <Icon title={(tr("Скачать") + " ") + p.name} onClick={() => download(p)}><Download /></Icon>
        <Icon title={(tr("Удалить") + " ") + p.name} onClick={() => {
          if (savePlugins(list.filter(x => x.name !== p.name)))
            notify(tr("Плагин удалён"), () => {
              const current = usePlugins.getState().list;
              if (!current.some(x => x.name === p.name)) savePlugins([...current, { ...p, enabled }]);
            });
        }}><Trash2 /></Icon>
        <button role="switch" aria-label={p.name} aria-checked={enabled} onClick={() =>
          savePlugins(list.map(x => x.name === p.name ? { ...x, enabled: !enabled } : x))}><i /></button>
      </div>)}
    </section>
    {draft && <Dialog title={publish ? tr("Публикация в маркете") : draft.name} close={close}>
      <form className="ext-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
        {publish ? <>
          <input required placeholder={tr("Название")} aria-label={tr("Название")} maxLength={60} value={draft.name} onChange={e => set({ ...draft, name: e.target.value })} />
          <input required placeholder={tr("Автор")} aria-label={tr("Автор")} maxLength={60} value={draft.author} onChange={e => set({ ...draft, author: e.target.value })} />
          <textarea placeholder={tr("Описание")} maxLength={300} value={draft.description || ''} onChange={e => set({ ...draft, description: e.target.value })} />
          <small>{tr("Автор, описание и исходный код станут доступны всем на этом сервере. Снять публикацию можно из этого браузера.")}</small>
        </> : <div><strong>{draft.author}</strong><p>{draft.description}</p></div>}
        {draft.sidebar && <span>{tr("Добавляет боковую панель")}</span>}
        {draft.skipHome && <span>{tr("Скрывает главное меню")}</span>}
        {draft.template && <pre>{draft.template}</pre>}
        {draft.code && <>
          <small>{tr("При запуске из меню доски команда получит название доски и содержимое выделенных карточек. Может добавить заметку или чеклист, показать сообщение.")}</small>
          <details><summary>{tr("Исходный код")}</summary><pre>{draft.code}</pre></details>
        </>}
        {error && <span role="alert">{error}</span>}
        <footer>
          <button type="button" onClick={close}>{tr("Закрыть")}</button>
          <button className="hc-primary" disabled={busy || (!publish && known(draft.name))}>
            {busy ? tr("Проверка…") : publish ? tr("Опубликовать") : known(draft.name) ? tr("Уже установлен") : tr("Установить")}
          </button>
        </footer>
      </form>
    </Dialog>}
  </main>;
}
