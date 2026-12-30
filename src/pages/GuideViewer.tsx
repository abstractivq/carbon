import { language, tr } from '../i18n';
import { prefs, usePrefs } from '../stores/preferences';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { ArrowLeft, MessageCircle, Ellipsis, Send, Trash2, X, CopyPlus, Info } from 'lucide-react';
import { useBoards } from '../stores/boardStore';
import { comment, changeComment, failure, copyGuide } from '../stores/guides';
import { db } from '../db/db';
import type { Publication, Board, Comment } from '../types/board';
import { Menu, Icon } from '../components/UI';
import { PublishMenu } from '../components/Publish';
import { Author, count, PublicationStar } from './Guides';
import { useEditor } from '../hooks/useEditor';
import { WorldLayer } from '../canvas/WorldLayer';
import { fit, zoomAt, limitCamera } from '../canvas/canvas-geometry';
import { prepare, grid } from '../canvas/useDrawTool';
import { drawInk } from '../canvas/paint';
import { background } from '../lib/appearance';
import { Lightbox } from '../cards/Attachment';

function Comments({ p, close }: { p: Publication; close: () => void }) {
  const [items, set] = useState<Comment[]>([]),
    [text, type] = useState(''),
    [busy, wait] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sub = liveQuery(() =>
      db.comments.where('publicationId').equals(p.id).sortBy('createdAt'),
    ).subscribe({ next: set, error: failure });
    return () => sub.unsubscribe();
  }, [p.id]);
  useLayoutEffect(() => {
    const el = feed.current!;
    el.scrollTop = el.scrollHeight;
  }, [items.at(-1)?.id]);
  async function send() {
    if (!text.trim() || busy) return;
    wait(true);
    try {
      await comment(p.id, text.trim());
      type('');
    } catch {
      failure();
    } finally {
      wait(false);
    }
  }
  return (
    <aside className="hc-comments">
      <div>
        <h2>{tr("Комментарии (")}{items.length})</h2>
        <Icon title={tr("Закрыть комментарии")} onClick={close}>
          <X />
        </Icon>
      </div>
      <div ref={feed} className="hc-feed">
        {!items.length && <p>{tr("Комментариев пока нет. Будь первым.")}</p>}
        {items.map((c) => (
          <div key={c.id} className="hc-comment">
            <div>
              <Author value={c} />
              <time>
                {new Date(c.createdAt).toLocaleString(language, {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
              {c.isMine && (
                <Icon title={tr("Удалить комментарий")} onClick={() => changeComment(c, true).catch(failure)}>
                  <Trash2 size={15} />
                </Icon>
              )}
            </div>
            <p>{c.text}</p>
          </div>
        ))}
      </div>
      <div className="hc-reply">
        <textarea
          autoFocus
          aria-label={tr("Комментарий")}
          rows={2}
          placeholder={tr("Написать комментарий…")}
          value={text}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <Icon title={tr("Отправить")} disabled={!text.trim() || busy} onClick={send}>
          <Send />
        </Icon>
      </div>
    </aside>
  );
}
function Reading({ p }: { p: Publication }) {
  const base: Board = { ...p.snapshot, id: p.id, isFavorite: false };
  const [camera, set] = useState(() => (p.isMine ? limitCamera(base.camera) : fit(base)));
  const theme = usePrefs(p => p.theme);
  const b = { ...base, camera };
  const ed = useEditor(b, true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pan = useRef<{ x: number; y: number } | undefined>(undefined);
  useLayoutEffect(() => {
    const el = canvas.current!;
    function draw() {
      const ctx = prepare(el, b);
      grid(ctx, b);
      drawInk(ctx, b, camera.zoom);
    }
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [p, camera, theme]);
  useEffect(() => {
    const surface = canvas.current!.parentElement!;
    function wheel(e: WheelEvent) {
      const list = (e.target as HTMLElement).closest('.hc-list');
      if (list && list.scrollHeight > list.clientHeight) return;
      e.preventDefault();
      const { wheelPan, cursor, speed } = prefs();
      if (wheelPan && !e.ctrlKey && !e.metaKey)
        set((c) => ({
          ...c,
          x: c.x - e.deltaX - (e.shiftKey ? e.deltaY : 0),
          y: c.y - (e.shiftKey ? 0 : e.deltaY),
        }));
      else
        set((c) =>
          zoomAt(
            c,
            cursor ? e.clientX : innerWidth / 2,
            cursor ? e.clientY : innerHeight / 2,
            c.zoom * Math.exp(-speed * e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)),
          ),
        );
    }
    surface.addEventListener('wheel', wheel, { passive: false });
    return () => surface.removeEventListener('wheel', wheel);
  }, []);
  const { viewer, view } = ed.attachments;
  return (
    <>
      <div
        data-background={b.background.bg.toLowerCase()}
        className="hc-surface hc-reading"
        style={
          b.background.kind === 'noise'
            ? background(b.background, camera.zoom, camera.x, camera.y)
            : { background: b.background.bg }
        }
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button > 1 || (e.target as HTMLElement).closest('a,button,video,.hc-play-area.playing'))
            return;
          pan.current = { x: e.clientX - camera.x, y: e.clientY - camera.y };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pan.current && e.buttons)
            set({ ...camera, x: e.clientX - pan.current.x, y: e.clientY - pan.current.y });
        }}
        onLostPointerCapture={() => {
          pan.current = undefined;
        }}
      >
        <canvas ref={canvas} className="hc-ink" />
        <WorldLayer ed={ed} />
      </div>
      {viewer && <Lightbox card={viewer} close={() => view(undefined)} />}
      {ed.message && (
        <div role="status" className="hc-toast hc-notice">
          {ed.message.text}
        </div>
      )}
    </>
  );
}
export function GuideViewer({ p }: { p: Publication }) {
  const source = useBoards((s) => s.boards.find((b) => b.id === p.sourceBoardId));
  const [drawer, open] = useState(false),
    [menu, toggle] = useState(''),
    [shown, show] = useState(false);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog')) {
        if (menu) toggle('');
        else open(false);
      }
    }
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);
  useEffect(() => {
    if (drawer) show(true);
  }, [drawer]);
  return (
    <div onClick={() => toggle('')}>
      <Reading key={p.updatedAt} p={p} />
      <div className="hc-reader">
        <a href="#/guides">
          <ArrowLeft />
          {tr("Библиотека")}
        </a>
        <strong>{p.title}</strong>
        <Author value={p} />
        <Icon
          title={tr("О публикации")}
          onClick={(e) => {
            e.stopPropagation();
            toggle(menu === 'info' ? '' : 'info');
          }}
        >
          <Info />
        </Icon>

        <PublicationStar p={p} />
        <Icon
          title={count(p.commentsCount, [tr("комментарий"), tr("комментария"), tr("комментариев")])}
          aria-pressed={drawer}
          onClick={() => open(!drawer)}
        >
          <MessageCircle />
          <span aria-hidden="true">{p.commentsCount}</span>
        </Icon>
        <Icon
          aria-expanded={menu === 'more'}
          title={tr("Меню публикации")}
          onClick={(e) => {
            e.stopPropagation();
            toggle(menu === 'more' ? '' : 'more');
          }}
        >
          <Ellipsis />
        </Icon>
        {menu === 'more' && (
          <Menu label={tr("Меню публикации")}>
            <button role="menuitem" onClick={() => copyGuide(p).catch(failure)}>
              <CopyPlus />
              {tr("Создать копию в проектах")}
            </button>
            {source && <PublishMenu board={source} details />}
          </Menu>
        )}
        {menu === 'info' && (
          <div className="hc-menu hc-info">
            <b>{p.title}</b>
            <p>{p.description}</p>
            {p.tags.map((t) => '#' + t).join(' ')}
          </div>
        )}
      </div>
      <div
        className={'hc-drawer' + (drawer ? ' shown' : '')}
        inert={!drawer}
        onTransitionEnd={() => {
          if (!drawer) show(false);
        }}
      >
        {(drawer || shown) && <Comments p={p} close={() => open(false)} />}
      </div>
    </div>
  );
}
