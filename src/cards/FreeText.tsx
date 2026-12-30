import { tr } from '../i18n';
import { useLayoutEffect, useRef } from 'react';
import type { TextCardData } from '../types/board';
import { BoardInput, LinkedText } from './BoardLinks';
import type { Editor } from '../hooks/useEditor';
import { textStyle } from '../lib/appearance';
export function FreeText({
  c,
  z,
  ed,
  active,
  editing,
}: {
  c: TextCardData;
  z: number;
  ed: Editor;
  active: boolean;
  editing: boolean;
}) {
  const draft = ed.caret?.id === c.id;
  const neighbor = c.graphNode && !active && ed.ids.length === 1 && ed.b.lines.some(l =>
    (l.fromCardId === ed.ids[0] && l.toCardId === c.id) || (l.toCardId === ed.ids[0] && l.fromCardId === c.id));
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);
  return (
    <div
      data-card={c.id}
      data-neighbor={neighbor || undefined}
      data-rgb={c.textColor}
      className={'hc-free' + (c.graphNode && !editing ? ' hc-node' : '') + (active && !editing ? ' hc-chosen' : '') + (c.locked ? ' hc-locked' : '')}
      style={{
        ...textStyle(c),
        zIndex: z,
        transform: 'translate(' + c.x + 'px,' + c.y + 'px)',
        minWidth: c.w,
        minHeight: c.h,
        pointerEvents: draft ? 'none' : undefined,
        opacity: c.opacity,
        color: c.textColor ?? (c.tinted ? 'var(--card-' + c.color + ')' : '#eeeeee'),
      }}
      onDoubleClick={() => {
        if (!ed.readOnly && ed.tool === 'cursor' && !c.locked) {
          ed.choose([c.id], 'text');
          ed.expand(true);
        }
      }}
    >
      <span aria-hidden={editing} style={{ visibility: editing ? 'hidden' : 'visible' }}>
        {!editing && c.text.includes('[[') ? <LinkedText ed={ed} c={c} /> : c.text + '\u200b'}
      </span>
      {editing && (
        <BoardInput
          ed={ed}
          c={c}
          inputRef={ref}
          data-caret={draft ? '' : undefined}
          aria-label={tr("Текст на холсте")}
          value={c.text}
          spellCheck={false}
          onChange={(e) =>
            draft
              ? ed.write(e.target.value)
              : ed.change({ ...c, text: e.target.value }, tr("Текст на холсте"), 'free' + c.id)
          }
          onBlur={() => {
            if (draft) return ed.setCaret(undefined);
            ed.edit();
            if (!c.text.trim()) ed.remove([c.id]);
          }}
        />
      )}
    </div>
  );
}
