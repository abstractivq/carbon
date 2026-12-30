import { tr } from '../i18n';
import { useState } from 'react';
import { Dialog } from '../components/UI';
import { useBoards } from '../stores/boardStore';
import { resolveLink } from '../lib/boardLinks';
import type { Editor } from '../hooks/useEditor';

export function GraphDialog({ ed, close }: { ed: Editor; close: () => void }) {
  const boards = useBoards((s) => s.boards);
  const [selected, select] = useState<string[]>([]);
  const targets = boards.filter(b => selected.includes(b.id));
  return (
    <Dialog title={tr("Добавить узлы графа")} close={close}>
      <div className="hc-graph-choices">
        {boards.map(b => (
          <label key={b.id}>
            <input type="checkbox" checked={selected.includes(b.id)}
              onChange={e => select(e.target.checked ? [...selected, b.id] : selected.filter(id => id !== b.id))} />
            {b.title}{b.id === ed.b.id && (" " + tr("(текущая)"))}
          </label>
        ))}
      </div>
      <footer>
        <button onClick={close}>{tr("Отмена")}</button>
        <button className="hc-primary" disabled={!targets.length} onClick={() => {
          ed.addGraph(targets);
          close();
        }}>{tr("Вставить")}{targets.length > 1 ? ' (' + targets.length + ')' : ''}</button>
      </footer>
    </Dialog>
  );
}

export function LinkDialog({ ed, link }: { ed: Editor; link: NonNullable<Editor['link']> }) {
  const close = () => ed.setLink(undefined);
  const boards = useBoards(s => s.boards);
  const [query, search] = useState('');
  const [caption, rename] = useState(link.source?.text.slice(link.start, link.end) ?? '');
  const source = link.source;
  const excluded = new Set([ed.b.id]);
  if (source?.graphNode) {
    const adjacent = new Set([source.id]);
    for (const line of ed.b.lines) {
      if (line.fromCardId === source.id && line.toCardId) adjacent.add(line.toCardId);
      if (line.toCardId === source.id && line.fromCardId) adjacent.add(line.fromCardId);
    }
    for (const card of ed.b.cards) {
      if (card.type !== 'text' || !adjacent.has(card.id)) continue;
      for (const [, label] of card.text.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
        const target = resolveLink(boards, ed.b.id, card, label);
        if (target) excluded.add(target.id);
      }
    }
  }
  const targets = boards.filter(b => !excluded.has(b.id) &&
    b.title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Dialog title={source?.graphNode ? tr("Добавить ветку") : tr("Ссылка на доску")} close={close}>
      <div className="hc-link-form">
        {!source?.graphNode && (
          <input aria-label={tr("Текст ссылки")} placeholder={tr("Текст ссылки (по умолчанию название доски)")}
            value={caption} onChange={e => rename(e.target.value)} />
        )}
        <input autoFocus aria-label={tr("Поиск по доскам")} placeholder={tr("Поиск по доскам")} value={query}
          onChange={e => search(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && targets.length && !e.nativeEvent.isComposing)
              ed.insertLink(targets[0], caption);
          }} />
        <div className="hc-graph-choices">
          {targets.map(b => (
            <button key={b.id} onClick={() => ed.insertLink(b, caption)}>{b.title}</button>
          ))}
          {!targets.length && <p>{boards.length < 2 ? tr("Сначала создай ещё одну доску.") : tr("Нет подходящих досок")}</p>}
        </div>
      </div>
      <footer><button onClick={close}>{tr("Отмена")}</button></footer>
    </Dialog>
  );
}

export function Backlinks({ current, close }: { current: string; close: () => void }) {
  const boards = useBoards(s => s.boards);
  const sources = boards.filter(board => board.id !== current && board.cards.some(card => {
    if (card.type !== 'text') return false;
    for (const [, label] of card.text.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
      if (resolveLink(boards, board.id, card, label)?.id === current) return true;
    }
    return false;
  }));
  return (
    <Dialog title={tr("Обратные ссылки")} close={close}>
      <p>{sources.length ? tr("На эту доску ссылаются") : tr("На эту доску пока нет ссылок.")}</p>
      <div className="hc-link-form">
        <div className="hc-graph-choices">
          {sources.map(board => (
            <button key={board.id} onClick={() => { location.hash = '/board/' + board.id; }}>
              {board.title}
            </button>
          ))}
        </div>
      </div>
      <footer><button onClick={close}>{tr("Закрыть")}</button></footer>
    </Dialog>
  );
}
