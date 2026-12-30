import { tr } from '../i18n';
import { useRef, useState } from 'react';
import { Check, GripVertical, Plus, X } from 'lucide-react';
import type { ChecklistCardData, ChecklistItem } from '../types/board';
import { item, type Editor } from '../hooks/useEditor';
import { Icon } from '../components/UI';
export function Checklist({ card: c, ed, field }: { card: ChecklistCardData; ed: Editor; field: string }) {
  const [line, mark] = useState(-1);
  const drag = useRef<{ index: number; y: number } | null>(null);
  const original = useRef('');
  const list = useRef<HTMLDivElement>(null);
  function change(items: ChecklistItem[], name: string, key?: string) {
    ed.change({ ...c, items }, name, key);
  }
  function focus(i: ChecklistItem) {
    ed.choose([c.id], i.id);
  }
  function add(index: number) {
    const items = c.items.slice(),
      next = item();
    items.splice(index, 0, next);
    change(items, tr("Добавление пункта"));
    focus(next);
  }
  function remove(index: number) {
    change(
      c.items.filter((_, j) => j !== index),
      tr("Удаление пункта"),
    );
  }
  function reorder() {
    const start = drag.current;
    if (start && line !== -1) {
      const items = c.items.slice();
      const [moved] = items.splice(start.index, 1);
      const to = line > start.index ? line - 1 : line;
      items.splice(to, 0, moved);
      if (to !== start.index) change(items, tr("Перестановка пунктов"));
    }
    drag.current = null;
    mark(-1);
  }
  return (
    <div className="hc-list" ref={list}>
      {!c.items.length && <small>{tr("Пунктов нет. Добавь первую задачу")}</small>}
      {c.items.map((i, n) => (
        <div key={i.id} className={'hc-item' + (line === n ? ' hc-before' : '')} data-row="">
          {!c.locked && (
            <button
              className="hc-grip"
              title={tr("Перетащить пункт")}
              aria-label={tr("Перетащить пункт")}
              data-grip=""
              onPointerDown={(e) => {
                if (e.button) return;
                e.preventDefault();
                drag.current = { index: n, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!drag.current || Math.abs(e.clientY - drag.current.y) < 4) return;
                const el = list.current!,
                  r = el.getBoundingClientRect();
                if (e.clientY < r.top + 16) el.scrollTop -= 8;
                if (e.clientY > r.bottom - 16) el.scrollTop += 8;
                const pos = Array.from(el.querySelectorAll('[data-row]')).findIndex((row) => {
                  const rect = row.getBoundingClientRect();
                  return e.clientY < rect.y + rect.height / 2;
                });
                mark(pos < 0 ? c.items.length : pos);
              }}
              onPointerUp={reorder}
              onPointerCancel={() => {
                drag.current = null;
                mark(-1);
              }}
            >
              <GripVertical size={13} />
            </button>
          )}
          <button
            disabled={c.locked}
            aria-label={i.text || tr("Отметить пункт")}
            aria-pressed={i.done}
            onClick={() =>
              change(
                c.items.map((a) => (a.id === i.id ? { ...a, done: !a.done } : a)),
                tr("Отметка пункта"),
              )
            }
          >
            <i>{i.done && <Check size={12} strokeWidth={3} />}</i>
          </button>
          {field === i.id ? (
            <textarea
              rows={1}
              autoFocus
              onFocus={(e) => {
                original.current = i.text;
                e.target.setSelectionRange(i.text.length, i.text.length);
                e.target.scrollIntoView({ block: 'nearest' });
              }}
              aria-label={tr("Текст пункта")}
              value={i.text}
              onChange={(e) =>
                change(
                  c.items.map((a) => (a.id === i.id ? { ...a, text: e.target.value } : a)),
                  tr("Текст пункта"),
                  i.id,
                )
              }
              onBlur={() => {
                if (!i.text.trim()) remove(n);
                ed.edit();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  if (!original.current) remove(n);
                  else
                    change(
                      c.items.map((a) => (a.id === i.id ? { ...a, text: original.current } : a)),
                      tr("Текст пункта"),
                      i.id,
                    );
                  ed.edit();
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (i.text.trim()) add(n + 1);
                  else e.currentTarget.blur();
                } else if (e.key === 'Backspace' && !i.text) {
                  e.preventDefault();
                  remove(n);
                  if (n > 0) focus(c.items[n - 1]);
                  else ed.edit();
                }
              }}
            />
          ) : (
            <button className="hc-task" disabled={c.locked} onClick={() => focus(i)}>
              {i.text || tr("Новый пункт")}
            </button>
          )}
          {!c.locked && (
            <Icon className="hc-cut" title={tr("Удалить пункт")} onClick={() => remove(n)}>
              <X size={14} />
            </Icon>
          )}
        </div>
      ))}
      {!c.locked && (
        <button
          className={'hc-add-task' + (line === c.items.length ? ' hc-before' : '')}
          onClick={() => add(c.items.length)}
        >
          <Plus size={14} />
          {tr("Добавить пункт")}
        </button>
      )}
    </div>
  );
}
