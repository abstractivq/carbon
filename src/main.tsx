import { language, tr } from "./i18n";
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import './styles/board.css';
import { db, protectAttachments } from './db/db';
import { connectGuides } from './stores/guides';
import { seed } from './db/seed';
import { useBoards } from './stores/boardStore';
import { useOverlay } from './stores/preferences';
import type { Profile } from './types/board';
import { restoreGraphStyle } from './lib/graph';
import { limitCamera } from './canvas/canvas-geometry';
import { App } from './App';
import './panels/dock.css';
import './styles/preferences.css';
document.documentElement.lang = language;
const root = createRoot(document.getElementById('root')!);
protectAttachments()
  .then(seed)
  .then(connectGuides)
  .then(async () => {
    const profile = (await db.meta.get('profile'))?.value as Profile | undefined;
    if (profile) useOverlay.setState({ profile });
    return db.boards.toArray();
  })
  .then((boards) => {
    for (const b of boards) {
      b.camera = limitCamera(b.camera);
      restoreGraphStyle(b);
    }
    if (!location.hash || location.hash === '#/') {
      const id = localStorage.getItem('hc:lastBoard');
      if (boards.some((b) => b.id === id)) history.replaceState(null, '', '#/board/' + id);
    }
    useBoards.setState({ boards });
    root.render(<App />);
  })
  .catch((error) => {
    console.error(error);
    root.render(<p>{tr("Не удалось открыть хранилище. Проверь доступ к данным сайта и обнови страницу.")}</p>);
  });
