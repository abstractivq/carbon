import { tr } from '../i18n';
import { runPlugin } from '../lib/runPlugin';
import { usePlugins, useSkipHome } from '../stores/plugins';
import { useNewBoard } from '../hooks/useNewBoard';
import {
  House, PanelLeft, Puzzle, BookOpen, Star, FileText,
  ArrowLeft,
  CornerUpLeft,
  Type,
  PenLine,
  ChevronDown,
  Plus,
  Trash2,
  Undo2,
  Redo2,
  Settings,
  CopyPlus,
  Download,
  Upload,
  ListChecks,
  Scan,
  Pencil,
  Keyboard,
  Search,
  Share2,
  Link2,
  SlidersHorizontal,
  Paperclip,
  MousePointer2,
  X,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import type { Board } from '../types/board';
import { Backlinks, GraphDialog } from './GraphDialog';
import { PublishMenu } from '../components/Publish';
import { names } from '../hooks/useTools';
import { useState, useMemo } from 'react';
import { Menu, Icon, Name } from '../components/UI';
import type { Ask } from '../App';
import { useBoards } from '../stores/boardStore';
import type { Editor } from '../hooks/useEditor';
import { exportBoardJson, importBoardJson, newBoard } from '../lib/export';
import { usePrefs, showModal } from '../stores/preferences';
import { keyName, type Action } from '../lib/hotkeys';

function SearchBox({ ed }: { ed: Editor }) {
  const [query, set] = useState(''),
    [index, jump] = useState(0);
  const term = query.trim().toLowerCase();
  const hits = useMemo(() => term ? ed.b.cards.flatMap(card => {
    const words = card.type === 'text' ? [card.title, card.text, ...Object.values(card.captions ?? {})]
      : card.type === 'checklist' ? [card.title, ...card.items.map(i => i.text)]
      : card.type === 'media' ? [card.name, card.caption] : [card.name];
    const word = words.find(t => t.toLowerCase().includes(term));
    if (!word) return [];
    const pos = word.toLowerCase().indexOf(term);
    return [{ card, word, pos }];
  }) : [], [ed.b.cards, term]);
  const start = Math.max(0, Math.min(index - 3, hits.length - 5));
  function go(i: number) {
    if (!hits.length) return;
    const n = (i + hits.length) % hits.length;
    jump(n + 1);
    ed.focusCard(hits[n].card);
  }
  return (
    <div className="hc-find hc-float" onClick={(e) => e.stopPropagation()}>
      <Search />
      <input
        autoFocus
        aria-label={tr("Найти на доске")}
        placeholder={tr("Поиск по доске…")}
        value={query}
        onChange={(e) => {
          set(e.target.value);
          jump(0);
        }}
        onKeyDown={(e) => {
          if (['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault();
            go(e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? (index ? index - 2 : -1) : index);
          }
        }}
      />
      <small role="status">
        {term && (!hits.length ? tr("Нет совпадений") : index ? index + ' / ' + hits.length : hits.length)}
      </small>
      <Icon title={tr("Предыдущий результат")} disabled={!hits.length} onClick={() => go(index ? index - 2 : -1)}>
        <ChevronUp />
      </Icon>
      <Icon title={tr("Следующий результат")} disabled={!hits.length} onClick={() => go(index)}>
        <ChevronDown />
      </Icon>
      {hits.length > 0 && (
        <div className="hc-find-results">
          {hits.slice(start, start + 5).map(({ card, word, pos }, i) => (
            <button key={card.id} aria-current={index === start + i + 1}
              onMouseDown={e => e.preventDefault()} onClick={() => go(start + i)}>
              {pos > 18 && '…'}{word.slice(Math.max(0, pos - 18), pos)}
              <mark>{word.slice(pos, pos + term.length)}</mark>
              {word.slice(pos + term.length, pos + term.length + 60)}
            </button>
          ))}
        </div>
      )}
      <Icon title={tr("Закрыть поиск")} onClick={ed.close}>
        <X />
      </Icon>
    </div>
  );
}
function Dock({ ed }: { ed: Editor }) {
  const hotkeys = usePrefs((p) => p.hotkeys);
  const label = (title: string, key: Action) =>
    title + (keyName(key, hotkeys) ? ' (' + keyName(key, hotkeys) + ')' : '');
  const cursor = ed.tool === 'cursor';
  return (
    <div className="hc-dock hc-float" role="toolbar" aria-label={tr("Инструменты")}>
      <Icon title={label(tr("Курсор"), 'cursor')} aria-pressed={cursor} onClick={() => ed.activate('cursor')}>
        <MousePointer2 />
      </Icon>
      <Icon title={label(tr("Заметка"), 'note')} onClick={() => ed.add()}>
        <Plus />
      </Icon>
      <Icon
        title={label(tr("Текст на холсте"), 'text')}
        aria-pressed={ed.tool === 'text'}
        onClick={() => ed.activate(ed.tool === 'text' ? 'cursor' : 'text')}
      >
        <Type />
      </Icon>
      <Icon title={label(tr("Новый чеклист"), 'checklist')} onClick={() => ed.add(true)}>
        <ListChecks />
      </Icon>
      <Icon
        title={label(tr("Рисовать"), 'marker')}
        aria-pressed={ed.drawing}
        onClick={() => {
          ed.expand(!ed.drawing);
          ed.activate(ed.drawing ? 'cursor' : 'marker');
        }}
      >
        <PenLine />
      </Icon>
      <Icon title={label(tr("Ссылка на доску"), 'link')} onMouseDown={(e) => e.preventDefault()} onClick={() => ed.requestLink()}>
        <Link2 />
      </Icon>
      <Icon title={label(tr("Добавить файл"), 'upload')} onClick={() => ed.attachments.pick()}>
        <Paperclip />
      </Icon>
      <hr />
      <Icon title={label(tr("Параметры"), 'panel')} aria-pressed={ed.panel} onClick={() => ed.expand(!ed.panel)}>
        <SlidersHorizontal />
      </Icon>
      <Icon
        title={label(tr("Найти на доске"), 'find')}
        aria-pressed={ed.menu === 'search'}
        onClick={(e) => {
          e.stopPropagation();
          ed.open(ed.menu === 'search' ? '' : 'search');
        }}
      >
        <Search />
      </Icon>
      <hr />
      <Icon title={label(tr("Отменить"), 'undo')} disabled={!ed.history.past.length} onClick={() => ed.travel()}>
        <Undo2 />
      </Icon>
      <Icon
        title={label(tr("Повторить"), 'redo')}
        disabled={!ed.history.future.length}
        onClick={() => ed.travel(true)}
      >
        <Redo2 />
      </Icon>
      <a href="#/settings" aria-label={tr("Настройки")} title={tr("Настройки")}>
        <Settings />
      </a>
    </div>
  );
}
function BoardSidebar({ current }: { current: string }) {
  const boards = useBoards(s => s.boards);
  const { creating, add } = useNewBoard();
  const [query, search] = useState('');
  return <nav className="hc-float ext-side" aria-label={tr("Доски")}>
    <button onClick={add} disabled={creating}><Plus />{tr("Новый холст")}</button>
    <a href="#/favorites"><Star />{tr("Избранное")}</a>
    <a href="#/guides"><BookOpen />{tr("Библиотека")}</a>
    <a href="#/plugins"><Puzzle />{tr("Плагины")}</a>
    <input placeholder={tr("Поиск по доскам")} aria-label={tr("Поиск по доскам")} value={query} onChange={e => search(e.target.value)} />
    {boards.filter(b => b.title.toLowerCase().includes(query.trim().toLowerCase())).map(b =>
      <a key={b.id} href={'#/board/' + b.id} aria-current={current === b.id ? 'page' : undefined}>
        <FileText /><span>{b.title}</span>
      </a>)}
  </nav>;
}

export function TopBar({ ed, ask, previous }: { ed: Editor; ask: Ask; previous?: Board }) {
  const { b, menu, open, zoom, history } = ed;
  const plugins = usePlugins(s => s.list);
  const sidebar = plugins.some(p => p.enabled && p.sidebar);
  const skipHome = useSkipHome();
  const [expanded, expandSide] = useState(() => sidebar && localStorage.getItem('hc:sidebar-collapsed') !== 'true');
  const [backlinks, showBacklinks] = useState(false);
  const [editing, edit] = useState(false);
  const status = useBoards((s) => s.status);

  const toggle = (s: string) => open(menu === s ? '' : s);
  return (
    <div className="hc-ui" onClick={e => { if (!(e.target as Element).closest('dialog')) open(''); }}>
      <div className="hc-left hc-float">
        {!skipHome && <a href="#/" aria-label={tr("На главную")} title={tr("На главную")}><House /></a>}
        {(sidebar || skipHome) && <Icon title={tr("Список досок")} aria-expanded={expanded}
          onClick={() => {
            if (sidebar) localStorage.setItem('hc:sidebar-collapsed', String(expanded));
            expandSide(!expanded);
          }}><PanelLeft /></Icon>}
        {previous && (
          <Icon title={tr("Назад к «") + previous.title + '»'} onClick={() => { location.hash = '/board/' + previous.id; }}>
            <ArrowLeft />
          </Icon>
        )}
        {editing ? (
          <Name
            value={b.title}
            commit={(title) => {
              if (title !== b.title) history.commit({ title }, tr("Название доски"));
              edit(false);
            }}
          />
        ) : (
          <button className="hc-boardname" data-saved={status === 'saved'} title={tr("Переименовать · ПКМ — действия с доской")}
            onClick={() => edit(true)}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); toggle('board'); }}
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); open('board'); } }}>
            {b.title}
          </button>
        )}
        {status === 'failed' && <span role="alert" title={tr("Не сохранено!")} aria-label={tr("Не сохранено!")}><AlertCircle className="hc-red" size={15} /></span>}
      </div>
      {expanded && !menu && <BoardSidebar current={b.id} />}
      <Dock ed={ed} />
      {backlinks && <Backlinks current={b.id} close={() => showBacklinks(false)} />}
      {menu === 'graph' && <GraphDialog ed={ed} close={ed.close} />}
      {ed.tool !== 'cursor' && (
        <button className="hc-indicator" onClick={() => ed.activate('cursor')}>
          {names[ed.tool]}
          {ed.tool === 'text'
            ? ''
            : ' · ' + (ed.tool === 'eraser' ? ed.settings.radius : ed.settings[ed.tool].width) + ' px'}
          <X size={14} />
        </button>
      )}
      {menu === 'search' && <SearchBox ed={ed} />}
      {menu === 'board' && (
        <Menu label={tr("Меню доски")} className="hc-board">
          <button role="menuitem" onClick={() => edit(true)}>
            <Pencil />
            {tr("Переименовать")}
          </button>
          <button role="menuitem" onClick={() => zoom(0)}>
            <Scan />
            {tr("Вписать всё")}
          </button>
          <button role="menuitem" onClick={() => zoom(1)}>
            <Plus />
            {tr("Масштаб 100%")}
          </button>
          <button role="menuitem" onClick={e => { e.stopPropagation(); open('graph'); }}>
            <Share2 />
            {tr("Добавить узел графа")}
          </button>
          <button role="menuitem" onClick={() => showBacklinks(true)}>
            <CornerUpLeft />
            {tr("Обратные ссылки")}
          </button>
          {plugins.filter(p => p.enabled && (p.template || p.code)).map(p =>
            <button role="menuitem" key={p.name} onClick={() => void runPlugin(p, ed)}>
              <FileText />{p.name}
            </button>)}
          <PublishMenu board={b} />
          <button role="menuitem" onClick={() => newBoard(b)}>
            <CopyPlus />
            {tr("Дублировать")}
          </button>
          <button role="menuitem" onClick={() => exportBoardJson(b)}>
            <Download />
            {tr("Экспорт JSON")}
          </button>
          <button
            role="menuitem"
            onClick={() => importBoardJson(() => ed.toast(tr("Не удалось открыть файл доски")))}
          >
            <Upload />
            {tr("Импорт JSON")}
          </button>
          <button role="menuitem" onClick={() => showModal('help')}>
            <Keyboard />
            {tr("Горячие клавиши")}
          </button>
          <button role="menuitem" className="hc-red" onClick={() => ask(b, 'delete')}>
            <Trash2 />
            {tr("Удалить доску")}
          </button>
        </Menu>
      )}
    </div>
  );
}
