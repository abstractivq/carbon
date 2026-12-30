import { removeTile } from './Guides';
import { PublishMenu } from '../components/Publish';
import { Guides, GuideGrid, count, guideCount } from './Guides';
import { useGuides, star } from '../stores/guides';
import { loadThumb, thumbs } from '../lib/attachments';
import { memo, useState, useEffect } from 'react';
import {
  Ellipsis,
  Search,
  Download,
  CopyPlus,
  Settings,
  Plus,
  BookOpen,
  Star,
  Puzzle,
  Pencil,
  Trash2,
  House,
  X,
} from 'lucide-react';
import { type Ask, APP_NAME } from '../App';
import { useNewBoard } from '../hooks/useNewBoard';
import { save, update } from '../stores/boardStore';
import { Menu, Icon, Name } from '../components/UI';
import type { Board } from '../types/board';
import { renderBoardPreview } from '../lib/preview';
import { newBoard, exportBoardJson } from '../lib/export';
import { background } from '../lib/appearance';

const Preview = memo(function Preview({ board }: { board: Board }) {
  const [loaded, show] = useState<{ board: Board; url?: string }>();
  useEffect(() => {
    if (board.previewDataUrl) return;
    const missing = board.cards.flatMap((c) =>
      c.type === 'media' && !thumbs.has(c.blobId) ? [c.blobId] : [],
    );
    if (!missing.length) return;
    let alive = true;
    Promise.allSettled(missing.map((id) => loadThumb(id))).then(() => {
      if (alive) show({ board, url: renderBoardPreview(board) });
    });
    return () => {
      alive = false;
    };
  }, [board]);
  const src = board.previewDataUrl || (loaded?.board === board && loaded.url) || renderBoardPreview(board);
  return src ? <img src={src} alt="" draggable="false" /> : <span>Пустой холст</span>;
});

export function HomePage({ boards, path, ask }: { boards: Board[]; path: string; ask: Ask }) {
  const [search, find] = useState(''),
    [searching, setSearching] = useState(false),
    [renaming, rename] = useState(''),
    [menu, toggle] = useState('');
  const fav = path === '#/favorites',
    guides = path === '#/guides';
  const publications = useGuides((s) => s.list);
  const liked = publications.filter((p) => p.liked);
  const shown = boards
    .filter((b) => (!fav || b.isFavorite) && b.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  function closeSearch() {
    setSearching(false);
    find('');
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menu) toggle('');
        else closeSearch();
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);

  const { creating, add } = useNewBoard();
  return (
    <main className="hc-home" onClick={() => toggle('')}>
      <header>
        {guides || fav ? (
          <a className="hc-return" href="#/" title="На главную" aria-label="На главную">
            <House />
          </a>
        ) : (
          <a href="#/" className="hc-logo">
            {APP_NAME}
          </a>
        )}
        {!(guides || fav) && (
          <a href="#/settings" title="Настройки" aria-label="Настройки">
            <Settings />
          </a>
        )}
      </header>
      <div className={guides || fav ? 'hc-library' : 'hc-workspace'}>
        {!guides && !fav && (
          <nav>
            <button className="hc-primary" disabled={creating} onClick={add}>
              <Plus />
              Новый холст
            </button>
            <a href="#/guides">
              <BookOpen />
              Библиотека
            </a>
            <a href="#/favorites">
              <Star />
              Избранное
            </a>
            <a href="#/plugins">
              <Puzzle />
              Плагины
            </a>
          </nav>
        )}
        {guides ? (
          <Guides />
        ) : (
          <section>
            {fav && (
              <>
                <div className="hc-library-head">
                  <h1>Избранное</h1>
                  <a href="#/guides">
                    <BookOpen />
                    Библиотека
                  </a>
                </div>
                <p>
                  {count(boards.filter((b) => b.isFavorite).length, ['доска', 'доски', 'досок'])} ·{' '}
                  {guideCount(liked.length)}
                </p>
              </>
            )}
            <div className="hc-heading">
              {searching ? (
                <label>
                  <Search />
                  <input
                    autoFocus
                    aria-label="Поиск по доскам"
                    placeholder="Поиск по доскам"
                    value={search}
                    onChange={(e) => find(e.target.value)}
                  />
                  <Icon title="Закрыть поиск" onClick={closeSearch}>
                    <X />
                  </Icon>
                </label>
              ) : (
                <>
                  {fav ? <h2>Мои доски</h2> : <h1>Мои проекты</h1>}
                  <Icon title="Поиск по доскам" onClick={() => setSearching(true)}>
                    <Search />
                  </Icon>
                </>
              )}
            </div>
            <div className={fav ? 'hc-grid' : 'hc-tiles'}>
              {shown.map((b) => (
                <article
                  key={b.id}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    toggle(b.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
                      e.preventDefault();
                      toggle(b.id);
                    }
                  }}
                >
                  <a href={'#/board/' + b.id} aria-label={b.title}>
                    <div className="hc-preview" style={background(b.background, 0.5)}>
                      <Preview board={b} />
                      {publications.some((p) => p.sourceBoardId === b.id) && (
                        <span className="hc-badge">Опубликовано</span>
                      )}
                    </div>
                    {renaming !== b.id && <strong title={b.title}>{b.title}</strong>}
                  </a>
                  {renaming === b.id && (
                    <Name value={b.title} commit={(title) => {
                      rename('');
                      if (title === b.title) return;
                      update({ ...b, title });
                      void save();
                    }} />
                  )}
                  <div className="hc-actions">
                    <Icon
                      title="Меню доски"
                      aria-haspopup="menu"
                      aria-expanded={menu === b.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggle(menu === b.id ? '' : b.id);
                      }}
                    >
                      <Ellipsis size={16} />
                    </Icon>
                    <Icon
                      title={b.isFavorite ? 'Убрать из избранного' : 'В избранное'}
                      aria-pressed={b.isFavorite}
                      onClick={(e) => removeTile(e.currentTarget, () => star(b))}
                    >
                      <Star size={16} fill={b.isFavorite ? 'currentColor' : 'none'} />
                    </Icon>
                  </div>
                  {menu === b.id && (
                    <Menu label="Меню доски">
                      <button role="menuitem" onClick={() => rename(b.id)}>
                        <Pencil />
                        Переименовать
                      </button>
                      <PublishMenu board={b} />
                      <button role="menuitem" onClick={() => newBoard(b)}>
                        <CopyPlus />
                        Дублировать
                      </button>
                      <button role="menuitem" onClick={() => exportBoardJson(b)}>
                        <Download />
                        Экспорт JSON
                      </button>
                      <button role="menuitem" className="hc-red" onClick={() => ask(b, 'delete')}>
                        <Trash2 />
                        Удалить
                      </button>
                    </Menu>
                  )}
                </article>
              ))}
            </div>
            {!shown.length && (
              <div className={fav ? 'hc-none' : 'hc-empty'}>
                {search ? (
                  <>
                    Ничего не нашлось<button onClick={closeSearch}>Сбросить поиск</button>
                  </>
                ) : fav ? (
                  'Отметь доску звёздочкой, чтобы она появилась здесь.'
                ) : (
                  'Здесь появится твой первый холст.'
                )}
              </div>
            )}
            {fav && (
              <>
                <h2 className="hc-liked">Из библиотеки</h2>
                {liked.length ? (
                  <GuideGrid items={liked} />
                ) : (
                  <p className="hc-none">Нажми на звёздочку в публикации, чтобы сохранить её здесь.</p>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
