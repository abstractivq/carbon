import { tr } from '../i18n';
import { useEffect, useState } from 'react';
import { Pencil, RotateCcw, X } from 'lucide-react';
import { actions, ids, normalize, match, combo, format, type Action } from '../lib/hotkeys';
import { changePrefs, showModal, usePrefs } from '../stores/preferences';
import { notify } from '../stores/guides';
import { Dialog, Icon } from './UI';
function Keys({ action }: { action: Action }) {
  const value = usePrefs((p) => combo(action, p.hotkeys));
  return (
    <span className="sc-keys">
      {value
        ? format(value)
            .split('+')
            .map((k) => <kbd key={k}>{k}</kbd>)
        : tr("Не назначено")}
    </span>
  );
}
const groups = [tr("Холст"), tr("Карточки"), tr("Рисование"), tr("Общее")];
export function Shortcuts({ help = false }: { help?: boolean }) {
  const keys = usePrefs((p) => p.hotkeys);
  const usePan = usePrefs((p) => p.wheelPan);
  const [query, filter] = useState(''),
    [record, listen] = useState<Action>(),
    [reset, confirm] = useState(false);
  const [conflict, ask] = useState<{ action: Action; other: Action; key: string }>();
  function bind(a: Action, key: string | null, other?: Action) {
    const next = { ...keys };
    if (key === actions[a][2]) delete next[a];
    else next[a] = key;
    if (other) next[other] = null;
    changePrefs({ hotkeys: next });
    ask(undefined);
    notify(actions[a][1] + ' · ' + (format(key) || tr("Не назначено")));
  }
  function propose(a: Action, key: string | null) {
    listen(undefined);
    const other = key && match(key, keys);
    if (other && other !== a) ask({ action: a, other, key });
    else bind(a, key);
  }
  useEffect(() => {
    if (!record) return;
    function key(e: KeyboardEvent) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || !record) return;
      if (e.key === 'Escape') {
        listen(undefined);
        return;
      }
      const k = normalize(e);
      if (k) propose(record, ['delete', 'backspace'].includes(k) ? null : k);
    }
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [record, keys]);
  const found = ids.filter((id) => actions[id][1].toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <p>
        {tr("Обычные клавиши не запускают команды при вводе текста.")}{' '}
        {help ? '' : tr("Esc отменяет запись, Backspace очищает сочетание.")}
      </p>
      <input
        className="pref-input"
        type="search"
        aria-label={tr("Найти действие")}
        placeholder={tr("Найти действие…")}
        value={query}
        onFocus={() => listen(undefined)}
        onChange={(e) => filter(e.target.value)}
      />
      {!found.length && <p>{tr("Действий не найдено")}</p>}
      {groups.map((g) => {
        const rows = found.filter((id) => actions[id][0] === g);
        return rows.length ? (
          <div key={g} className="sc-group">
            <h3>{g}</h3>
            {rows.map((id) => (
              <div key={id} className="sc-row">
                <span>
                  {actions[id][1]}
                  {keys[id] !== undefined && <i title={tr("Изменено")} />}
                </span>
                {record === id ? (
                  <button className="sc-listening" onClick={() => listen(undefined)}>
                    {tr("Нажми комбинацию…")} <X size={14} />
                  </button>
                ) : (
                  <>
                    <Keys action={id} />
                    {!help && (
                      <div>
                        {keys[id] !== undefined && (
                          <Icon
                            title={(tr("Сбросить ·") + " ") + actions[id][1]}
                            onClick={() => propose(id, actions[id][2])}
                          >
                            <RotateCcw size={15} />
                          </Icon>
                        )}
                        <Icon title={(tr("Изменить ·") + " ") + actions[id][1]} onClick={() => listen(id)}>
                          <Pencil size={15} />
                        </Icon>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        ) : null;
      })}
      <p>
        {tr("Тяни пустое место для панорамы. Правая кнопка мыши с перетаскиванием рисует линию.")}{' '}
        {usePan ? tr("Колесо сдвигает холст, Ctrl + колесо меняет масштаб.") : tr("Колесо меняет масштаб.")}
      </p>
      {!help && (
        <button className="pref-reset" onClick={() => confirm(true)}>
          {tr("Сбросить все клавиши")}
        </button>
      )}
      {reset && (
        <Dialog title={tr("Сбросить все клавиши?")} close={() => confirm(false)}>
          <p>{tr("Все действия вернутся к исходным сочетаниям.")}</p>
          <footer>
            <button onClick={() => confirm(false)}>{tr("Отмена")}</button>
            <button
              className="hc-primary"
              onClick={() => {
                changePrefs({ hotkeys: {} });
                confirm(false);
              }}
            >
              {tr("Сбросить")}
            </button>
          </footer>
        </Dialog>
      )}
      {conflict && (
        <Dialog title={tr("Комбинация занята")} close={() => ask(undefined)}>
          <p>
            {format(conflict.key)} {tr("уже используется для действия «")}{actions[conflict.other][1]}{tr("». Убрать эту привязку и назначить сочетание для «")}{actions[conflict.action][1]}»?
          </p>
          <footer>
            <button onClick={() => ask(undefined)}>{tr("Отмена")}</button>
            <button
              className="hc-primary"
              onClick={() => bind(conflict.action, conflict.key, conflict.other)}
            >
              {tr("Переназначить")}
            </button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
export function ShortcutDialog() {
  return (
    <Dialog title={tr("Горячие клавиши")} close={() => showModal()}>
      <div className="sc-help">
        <Shortcuts help />
      </div>
      <footer>
        <button onClick={() => showModal()}>{tr("Закрыть")}</button>
      </footer>
    </Dialog>
  );
}
