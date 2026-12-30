export const actions = {
  pan: ['Холст', 'Панорама', 'space'],
  resetZoom: ['Холст', 'Масштаб 100%', '0'],
  fit: ['Холст', 'Вписать всё', 'shift+1'],
  zoomIn: ['Холст', 'Приблизить', '='],
  zoomOut: ['Холст', 'Отдалить', '-'],
  find: ['Холст', 'Найти на доске', 'mod+f'],
  panel: ['Холст', 'Панель инструментов', 'b'],
  link: ['Карточки', 'Ссылка на доску', 'mod+k'],
  graph: ['Холст', 'Добавить узел графа', 'g'],
  note: ['Карточки', 'Новая заметка', 'n'],
  text: ['Карточки', 'Текст на холсте', 't'],
  checklist: ['Карточки', 'Новый чеклист', 'c'],
  upload: ['Карточки', 'Добавить файл или медиа', 'u'],
  remove: ['Карточки', 'Удалить выделенное', 'delete'],
  duplicate: ['Карточки', 'Дублировать', 'mod+d'],
  copy: ['Карточки', 'Копировать', 'mod+c'],
  paste: ['Карточки', 'Вставить', 'mod+v'],
  select: ['Карточки', 'Выделить всё', 'mod+a'],
  fold: ['Карточки', 'Свернуть или развернуть', 'mod+e'],
  lock: ['Карточки', 'Заблокировать или разблокировать', 'mod+l'],
  pin: ['Карточки', 'Закрепить или открепить', 'mod+p'],
  marker: ['Рисование', 'Маркер', '1'],
  pen: ['Рисование', 'Ручка', '2'],
  pencil: ['Рисование', 'Карандаш', '3'],
  eraser: ['Рисование', 'Ластик', '4'],
  cursor: ['Рисование', 'Курсор', 'v'],
  exit: ['Общее', 'Снять выделение или выйти из инструмента', 'escape'],
  undo: ['Общее', 'Отменить', 'mod+z'],
  redo: ['Общее', 'Повторить', 'mod+shift+z'],
  save: ['Общее', 'Сохранить сейчас', 'mod+s'],
  help: ['Общее', 'Горячие клавиши', 'shift+/'],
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
  space: 'Пробел',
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
