import { tr } from './i18n';
import { useSkipHome } from './stores/plugins';
import { useNewBoard } from './hooks/useNewBoard';
import './styles/plugins.css';
import { useState, useEffect, lazy, Suspense } from 'react';
import { GuideFeedback } from './components/Publish';
import { useGuides, dismiss } from './stores/guides';

import './styles/guides.css';
import { ShortcutDialog } from './components/Shortcuts';
import { useOverlay, showModal } from './stores/preferences';
import { useHotkeys } from './hooks/useHotkeys';
import { HomePage } from './pages/HomePage';
import { BoardPage } from './pages/BoardPage';
import { useBoards, flushPreviews, save, remove } from './stores/boardStore';
import { Dialog } from './components/UI';
import type { Board } from './types/board';
const Plugins = lazy(() => import('./pages/Plugins').then(m => ({ default: m.Plugins })));
function DirectBoard({ boards }: { boards: Board[] }) {
  const { add, creating } = useNewBoard();
  const lastId = localStorage.getItem('hc:lastBoard');
  const last = boards.find(b => b.id === lastId) ?? boards[0];
  useEffect(() => {
    if (last && (!location.hash || location.hash === '#/')) location.replace('#/board/' + last.id);
  }, [last]);
  if (last) return null;
  return <main className="hc-home ext-empty">
    <button className="hc-primary" disabled={creating} onClick={add}>{tr("Новый холст")}</button>
    <a href="#/plugins">{tr("Плагины")}</a>
  </main>;
}
const GuideViewer = lazy(() => import('./pages/GuideViewer').then(m => ({ default: m.GuideViewer })));
const Settings = lazy(() => import('./pages/Settings').then(({ Settings }) => ({ default: Settings })));
export const APP_NAME = 'carbon';
export function App() {
  useHotkeys();
  const skipHome = useSkipHome();
  const overlay = useOverlay((s) => s.modal);
  const [trail, setTrail] = useState<string[]>([]);
  const [backupBack, rememberBackup] = useState('');
  const [back, remember] = useState<string>(history.state?.settingsBack || '');
  const [path, setPath] = useState(location.hash);
  const [modal, show] = useState<{ action: 'delete'; board: Board }>();
  const [error, setError] = useState('');
  const boards = useBoards((s) => s.boards);
  const status = useBoards((s) => s.status);
  useEffect(() => {
    const route = (event: HashChangeEvent) => {
      showModal();
      const from = new URL(event.oldURL).hash || '#/';
      const next = new URL(event.newURL).hash;
      setTrail((ids) => {
        if (!from.startsWith('#/board/') || !next.startsWith('#/board/')) return [];
        if (ids.at(-1) === next.slice(8)) return ids.slice(0, -1);
        return [...ids, from.slice(8)];
      });
      if (location.hash === '#/backup') rememberBackup(from);
      if (location.hash === '#/settings' && from !== '#/backup') {
        remember(from);
        history.replaceState({ settingsBack: from }, '');
      }
      dismiss();
      flushPreviews();
      void save();
      show(undefined);
      setPath(location.hash);
    };
    window.addEventListener('hashchange', route);
    return () => window.removeEventListener('hashchange', route);
  }, []);
  const guides = useGuides((s) => s.list);
  const guide = guides.find((p) => path === '#/guides/' + p.id);
  const board = boards.find((b) => '#/board/' + b.id === path);
  useEffect(() => {
    if (board) localStorage.setItem('hc:lastBoard', board.id);
    else {
      const last = localStorage.getItem('hc:lastBoard');
      if (last && !boards.some((b) => b.id === last)) localStorage.removeItem('hc:lastBoard');
    }
  }, [board?.id, path, boards.length]);
  const close = () => {
    show(undefined);
    setError('');
  };
  const ask = (board: Board, action: 'delete') => show({ action, board });
  return (
    <>
      <GuideFeedback />
      {overlay === 'help' ? <ShortcutDialog /> : null}
      <div key={path} className="hc-page">
        {path === '#/plugins' ? (
          <Suspense fallback={null}><Plugins /></Suspense>
        ) : skipHome && (!path || path === '#/') ? (
          <DirectBoard boards={boards} />
        ) : path === '#/settings' || path === '#/backup' ? (
          <Suspense fallback={<main className="pref" aria-busy="true" />}>
            <Settings
              backup={path === '#/backup'}
              back={path === '#/backup' ? backupBack : back}
              boardId={back.startsWith('#/board/') ? back.slice(8) : undefined}
            />
          </Suspense>
        ) : guide ? (
          <Suspense fallback={<main aria-busy="true" />}><GuideViewer key={guide.id} p={guide} /></Suspense>
        ) : board ? (
          <BoardPage key={board.id} board={board} ask={ask} previous={boards.find(b => b.id === trail.at(-1))} />
        ) : (
          <HomePage boards={boards} path={path} ask={ask} />
        )}
      </div>
      {status === 'failed' && (
        <div role="alert" className="hc-toast">
          {tr("Не удалось сохранить. Проверь место на диске. Повторю через 5 секунд.")}
        </div>
      )}
      {modal && (
          <Dialog title={tr("Удалить доску «") + modal.board.title + '»?'} close={close}>
            {guides.some((p) => p.sourceBoardId === modal.board.id) && (
              <p>{tr("Доска опубликована в библиотеке. Публикация и комментарии тоже удалятся.")}</p>
            )}
            <p>{tr("Карточки, рисунки и файлы внутри тоже удалятся. Это нельзя отменить.")}</p>
            {error}
            <footer>
              <button onClick={close}>{tr("Отмена")}</button>
              <button
                className="hc-danger"
                onClick={async () => {
                  try {
                    await remove(modal.board.id);
                    close();
                    if (board) location.hash = '/';
                  } catch {
                    setError(tr("Не удалось удалить доску"));
                  }
                }}
              >
                {tr("Удалить")}
              </button>
            </footer>
          </Dialog>
        )}
    </>
  );
}
export type Ask = (board: Board, action: 'delete') => void;
