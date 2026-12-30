import { tr } from '../i18n';
export const actions = {
  pan: [tr("Холст"), tr("Панорама"), 'space'],
  resetZoom: [tr("Холст"), tr("Масштаб 100%"), '0'],
  fit: [tr("Холст"), tr("Вписать всё"), 'shift+1'],
  zoomIn: [tr("Холст"), tr("Приблизить"), '='],
  zoomOut: [tr("Холст"), tr("Отдалить"), '-'],
  find: [tr("Холст"), tr("Найти на доске"), 'mod+f'],
  panel: [tr("Холст"), tr("Панель инструментов"), 'b'],
  link: [tr("Карточки"), tr("Ссылка на доску"), 'mod+k'],
  graph: [tr("Холст"), tr("Добавить узел графа"), 'g'],
  note: [tr("Карточки"), tr("Новая заметка"), 'n'],
  text: [tr("Карточки"), tr("Текст на холсте"), 't'],
  checklist: [tr("Карточки"), tr("Новый чеклист"), 'c'],
  upload: [tr("Карточки"), tr("Добавить файл или медиа"), 'u'],
  remove: [tr("Карточки"), tr("Удалить выделенное"), 'delete'],
  duplicate: [tr("Карточки"), tr("Дублировать"), 'mod+d'],
  copy: [tr("Карточки"), tr("Копировать"), 'mod+c'],
  paste: [tr("Карточки"), tr("Вставить"), 'mod+v'],
  select: [tr("Карточки"), tr("Выделить всё"), 'mod+a'],
  fold: [tr("Карточки"), tr("Свернуть или развернуть"), 'mod+e'],
  lock: [tr("Карточки"), tr("Заблокировать или разблокировать"), 'mod+l'],
  pin: [tr("Карточки"), tr("Закрепить или открепить"), 'mod+p'],
  marker: [tr("Рисование"), tr("Маркер"), '1'],
  pen: [tr("Рисование"), tr("Ручка"), '2'],
  pencil: [tr("Рисование"), tr("Карандаш"), '3'],
  eraser: [tr("Рисование"), tr("Ластик"), '4'],
  cursor: [tr("Рисование"), tr("Курсор"), 'v'],
  exit: [tr("Общее"), tr("Снять выделение или выйти из инструмента"), 'escape'],
  undo: [tr("Общее"), tr("Отменить"), 'mod+z'],
  redo: [tr("Общее"), tr("Повторить"), 'mod+shift+z'],
  save: [tr("Общее"), tr("Сохранить сейчас"), 'mod+s'],
  help: [tr("Общее"), tr("Горячие клавиши"), 'shift+/'],
} as const;
export type Action = keyof typeof actions;
export const ids = Object.keys(actions) as Action[];
export type Bindings = Partial<Record<Action, string | null>>;
export const combo = (a: Action, keys: Bindings) => (keys[a] === undefined ? actions[a][2] : keys[a]);
const aliases: Partial<Record<Action, string[]>> = {
  redo: ['mod+y'],
  remove: ['backspace'],
  zoomIn: ['shift+=', 'numpadadd'],
  zoomOut: ['numpadsubtract'],
};
export function match(key: string, keys: Bindings) {
  return (
    ids.find((a) => combo(a, keys) === key) ||
    ids.find((a) => combo(a, keys) === actions[a][2] && aliases[a]?.includes(key))
  );
}
const codes: Record<string, string> = {
  Equal: '=',
  Minus: '-',
  Slash: '/',
  Period: '.',
  Comma: ',',
  Semicolon: ';',
  BracketLeft: '[',
  BracketRight: ']',
  Quote: "'",
  Backquote: '`',
  Backslash: '\\',
};
export function normalize(e: KeyboardEvent) {
  if (!e.code || /^(Shift|Control|Alt|Meta|CapsLock|Unidentified)/.test(e.code)) return '';
  const key = codes[e.code] || e.code.replace(/^(Key|Digit)/, '').toLowerCase();
  return [e.ctrlKey || e.metaKey ? 'mod' : '', e.altKey ? 'alt' : '', e.shiftKey ? 'shift' : '', key]
    .filter(Boolean)
    .join('+');
}
const labels: Record<string, string> = {
  mod: /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl',
  shift: 'Shift',
  alt: 'Alt',
  space: tr("Пробел"),
  delete: 'Del',
  escape: 'Esc',
  enter: 'Enter',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
};
export const format = (s: string | null) =>
  s
    ? s
        .split('+')
        .map((k) => labels[k] || k.toUpperCase())
        .join('+')
    : '';
export const keyName = (a: Action, keys: Bindings) => format(combo(a, keys));
