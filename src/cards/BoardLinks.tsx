import { tr } from '../i18n';
import { resolveLink } from '../lib/boardLinks';
import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type RefObject } from 'react';
import { labelSize } from '../lib/labels';
import { createPortal } from 'react-dom';
import { ArrowUpRight } from 'lucide-react';
import type { TextCardData, Board } from '../types/board';
import type { Editor } from '../hooks/useEditor';
import { useBoards } from '../stores/boardStore';

type Props = { c: TextCardData; ed: Editor };
export function LinkedText({ c, ed }: Props) {
  const boards = useBoards((s) => s.boards);
  return (
    <>
      {c.text.split(/(\[\[[^\]\n]+\]\])/g).map((part, i) => {
        if (i % 2 === 0) return part;
        const label = part.slice(2, -2);
        const board = resolveLink(boards, ed.b.id, c, label);
        const caption = Object.hasOwn(c.captions ?? {}, label) ? c.captions?.[label] : undefined;
        if (!board)
          return (
            <span key={i} title={tr("Доска недоступна")} className="hc-missing">
              {caption ?? label}
            </span>
          );
        return (
          <a
            key={i}
            className="hc-board-link"
            aria-label={caption ?? board.title}
            href={'#/board/' + board.id}
            title={tr("Открыть «") + board.title + '»'}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            {caption ?? board.title}
          </a>
        );
      })}
    </>
  );
}

export function BoardInput({
  ed,
  c,
  inputRef,
  ...props
}: Props & ComponentPropsWithoutRef<'textarea'> & { inputRef?: RefObject<HTMLTextAreaElement | null> }) {
  const picking = ed.caret?.id === c.id && c.text.startsWith('[[');
  const local = useRef<HTMLTextAreaElement>(null);
  const ref = inputRef ?? local;
  const [start, setStart] = useState(-1);
  const [index, select] = useState(0);
  const [pos, position] = useState({ left: 0, top: 0 });
  const boards = useBoards((s) => s.boards);
  const [query, filter] = useState('');
  const hits =
    start < 0 ? [] : boards.filter((b) => b.id !== ed.b.id && b.title.toLowerCase().includes(query));
  function refresh(el: HTMLTextAreaElement) {
    const before = el.value.slice(0, el.selectionStart);
    const match = /\[\[[^\]\n]*$/.exec(before);
    if (!match || el.selectionStart !== el.selectionEnd) {
      setStart(-1);
      return;
    }
    const r = el.getBoundingClientRect();
    position({
      left: Math.max(8, Math.min(innerWidth - 284, r.left)),
      top: Math.max(8, Math.min(innerHeight - 230, r.top + Math.min(42, r.height) + 5)),
    });
    filter(match[0].slice(2).trim().toLowerCase());
    setStart(match.index);
    select(0);
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    if (c.text.endsWith('[[')) {
      el.setSelectionRange(c.text.length, c.text.length);
      refresh(el);
    }
  }, []);
  function pick(board: Board) {
    const el = ref.current!;
    const tail = c.text.slice(el.selectionStart).replace(/^\]\]/, '');
    let label = board.title.replaceAll(']', '］').replaceAll('\n', ' ');
    while (Object.hasOwn(c.links ?? {}, label) && c.links?.[label] !== board.id) label += ' ·';
    const prefix = c.text.slice(0, start) + '[[' + label + ']]';
    const links = { ...c.links, [label]: board.id };
    if (picking) {
      ed.write(prefix + tail, undefined, links);
      ed.choose([]);
      return;
    }
    ed.change({ ...c, text: prefix + tail, links }, tr("Ссылка на доску"));
    setStart(-1);
    requestAnimationFrame(() => el.setSelectionRange(prefix.length, prefix.length));
  }
  return (
    <>
      <textarea
        {...props}
        ref={ref}
        aria-controls={start >= 0 ? 'hc-board-choices' : undefined}
        aria-activedescendant={hits[index] ? 'board-choice-' + index : undefined}
        aria-autocomplete="list"
        onChange={(e) => {
          const text = e.currentTarget.value;
          if (picking && text.startsWith('[[') && !text.includes(']]'))
            ed.setCaret(labelSize({ ...c, text }));
          else if (text.includes(']]')) {
            const links = { ...c.links };
            for (const [_, label] of text.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
              if (Object.hasOwn(links, label)) continue;
              const target = boards.find((b) => b.id !== ed.b.id && b.title === label);
              if (target) links[label] = target.id;
            }
            if (ed.caret?.id === c.id) ed.write(text, undefined, links);
            else ed.change({ ...c, text, links }, tr("Текст"), (c.free ? 'free' : 'text') + c.id);
          } else props.onChange?.(e);
          refresh(e.currentTarget);
        }}
        onClick={(e) => refresh(e.currentTarget)}
        onKeyDown={(e) => {
          if (start < 0 || e.nativeEvent.isComposing) return;
          if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) {
            e.preventDefault();
            e.stopPropagation();
            if (e.key === 'Escape') {
              if (picking) ed.setCaret(undefined);
              else if (c.free && start === 0 && c.text === '[[') ed.remove([c.id]);
              else setStart(-1);
            } else if (e.key === 'Enter') {
              if (hits[index]) pick(hits[index]);
            } else if (hits.length) {
              const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
              select(next);
              document.getElementById('board-choice-' + next)?.scrollIntoView({ block: 'nearest' });
            }
          } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) setStart(-1);
        }}
      />
      {start >= 0 &&
        createPortal(
          <div
            id="hc-board-choices"
            className="hc-board-picker"
            style={pos}
            role="listbox"
            aria-label={tr("Ссылка на доску")}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onWheel={(e) => e.stopPropagation()}
          >
            {hits.length ? (
              hits.map((b, i) => (
                <button
                  type="button"
                  key={b.id}
                  id={'board-choice-' + i}
                  role="option"
                  aria-selected={index === i}
                  onClick={() => pick(b)}
                >
                  <ArrowUpRight />
                  <span>{b.title}</span>
                  <small>{b.cards.length} {tr("шт.")}</small>
                </button>
              ))
            ) : (
              <p>{boards.length < 2 ? tr("Сначала создай вторую доску") : tr("Доска не найдена")}</p>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
