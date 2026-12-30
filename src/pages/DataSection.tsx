import { tr } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Trash2, RefreshCw } from 'lucide-react';
import { db } from '../db/db';
import { notify } from '../stores/guides';
import { useBoards } from '../stores/boardStore';
import { bytes, mb } from '../lib/attachments';
import { readBackup, restore, exportAllData, clearAll } from '../lib/backup';
import { Dialog, Icon } from '../components/UI';
export function DataSection() {
  const boards = useBoards((s) => s.boards);
  const [stats, set] = useState({ usage: 0, quota: 0, files: 0, size: 0 }),
    [busy, wait] = useState(false),
    [modal, show] = useState(''),
    [ok, agree] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const backup = useRef<Awaited<ReturnType<typeof readBackup>> | null>(null);
  async function refresh() {
    const { usage = 0, quota = 0 } =
      (await navigator.storage?.estimate?.().catch(() => ({ usage: 0, quota: 0 }))) ?? {};
    let size = 0,
      files = 0;
    await db.blobs.each((f) => {
      files++;
      size += f.size;
    });
    set({ usage, quota, size, files });
  }
  useEffect(() => {
    void refresh();
  }, []);
  function close() {
    if (!busy) {
      show('');
      agree(false);
      backup.current = null;
    }
  }
  async function run(task: () => Promise<void>) {
    wait(true);
    try {
      await task();
      await refresh();
    } catch {
      notify(tr("Операция не выполнена. Проверь файл и свободное место."));
    } finally {
      backup.current = null;
      wait(false);
      show('');
      agree(false);
    }
  }
  async function load(file: File) {
    wait(true);
    try {
      backup.current = await readBackup(file);
      show('import');
    } catch {
      notify(tr("Не удалось прочитать резервную копию. Данные не изменены."));
    } finally {
      wait(false);
    }
  }
  function importData(replace: boolean) {
    const data = backup.current!;
    void run(async () => {
      await restore(data, replace);
      notify((tr("Импортировано досок —") + " ") + data.boards.length + (tr(", публикаций —") + " ") + data.publications.length);
    });
  }
  return (
    <>
      <div className="pref-storage">
        <b>{tr("Хранилище")}</b>
        <Icon title={tr("Обновить")} onClick={() => void refresh()}>
          <RefreshCw size={16} />
        </Icon>
      </div>
      <progress value={stats.usage} max={stats.quota || 1} />
      <p>
        {stats.quota
          ? (tr("Использовано") + " ") + bytes(stats.usage) + (" " + tr("из примерно") + " ") + bytes(stats.quota)
          : tr("Браузер не сообщил объём хранилища")}
      </p>
      <dl>
        {[
          [tr("Доски"), boards.length],
          [tr("Карточки"), boards.reduce((n, b) => n + b.cards.length, 0)],
          [tr("Штрихи"), boards.reduce((n, b) => n + b.strokes.length, 0)],
          [tr("Файлы"), stats.files + ' · ' + bytes(stats.size)],
        ].map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <h3>{tr("Резервная копия")}</h3>
      <p>{tr("Один JSON со всеми досками, вложениями, публикациями, комментариями, профилем и настройками.")}</p>
      <input
        hidden
        ref={input}
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void load(f);
        }}
      />
      <fieldset disabled={busy}>
        <button
          className="pref-action"
          onClick={() => (stats.size >= 50 * mb ? show('large') : void run(exportAllData))}
        >
          <Download />
          {tr("Экспорт всех данных")}
        </button>
        <button className="pref-action" onClick={() => input.current?.click()}>
          <Upload />
          {tr("Импорт данных")}
        </button>
        <button className="pref-action hc-red" onClick={() => show('clear')}>
          <Trash2 />
          {tr("Очистить всё")}
        </button>
      </fieldset>
      {busy && <p role="status">{tr("Работаю с данными…")}</p>}
      {modal === 'large' && (
        <Dialog title={tr("Большой архив")} close={close}>
          <p>{tr("Вложения занимают")} {bytes(stats.size)}{tr(". Для создания JSON понадобится больше места и памяти.")}</p>
          <footer>
            <button onClick={close}>{tr("Отмена")}</button>
            <button disabled={busy} onClick={() => run(exportAllData)}>
              {tr("Скачать")}
            </button>
          </footer>
        </Dialog>
      )}
      {modal === 'import' && (
        <Dialog title={tr("Импорт данных")} close={close}>
          <p>
            {tr("Досок в архиве —")} {backup.current?.boards.length}{tr(", публикаций —")}{' '}
            {backup.current?.publications.length}{tr(". При добавлении твой профиль и настройки сохранятся.")}
          </p>
          <footer>
            <button onClick={close}>{tr("Отмена")}</button>
            <button className="hc-red" onClick={() => show('replace')}>
              {tr("Заменить всё")}
            </button>
            <button disabled={busy} className="hc-primary" onClick={() => importData(false)}>
              {tr("Добавить")}
            </button>
          </footer>
        </Dialog>
      )}
      {(modal === 'clear' || modal === 'replace') && (
        <Dialog title={modal === 'clear' ? tr("Удалить все данные?") : tr("Заменить все данные?")} close={close}>
          <p>{tr("Текущие доски, публикации, файлы, профиль и настройки исчезнут. Отменить это действие нельзя.")}</p>
          <label className="pref-ack">
            <input type="checkbox" checked={ok} onChange={(e) => agree(e.target.checked)} />{tr("Я понимаю")}
          </label>
          <footer>
            <button onClick={close}>{tr("Отмена")}</button>
            <button
              disabled={!ok || busy}
              className="hc-danger"
              onClick={() => (modal === 'clear' ? run(clearAll) : importData(true))}
            >
              {modal === 'clear' ? tr("Удалить всё") : tr("Заменить всё")}
            </button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
