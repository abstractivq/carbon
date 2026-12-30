import { tr } from '../i18n';
import { keyName } from '../lib/hotkeys';
import { usePrefs } from '../stores/preferences';
import { canOpen, fileAction } from '../lib/attachments';
import { useLayoutEffect, useRef } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Clipboard,
  Copy,
  CopyPlus,
  Lock,
  LockOpen,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Scan,
  StickyNote,
  Type,
  ListChecks,
  Settings2,
  ZoomIn,
  Download,
  ExternalLink,
  Replace,
  Paperclip,
  Link2,
  Maximize2,
  Image,
} from 'lucide-react';
import type { Editor, Context } from '../hooks/useEditor';
export function ContextMenu({ ed, point }: { ed: Editor; point: Context }) {
  const keys = usePrefs((p) => p.hotkeys);
  const ref = useRef<HTMLDivElement>(null);
  const card = point.card;
  useLayoutEffect(() => {
    const el = ref.current!;
    el.style.left = Math.max(6, Math.min(innerWidth - el.offsetWidth - 8, point.x)) + 'px';
    el.style.top = Math.max(6, Math.min(innerHeight - el.offsetHeight - 8, point.y)) + 'px';
    el.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      if (!el.contains(e.target as Node)) ed.popup(undefined);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [point]);
  const locked = ed.selected.every((c) => c.locked);
  return (
    <div
      className="hc-menu hc-context"
      role="menu"
      aria-label={card ? tr("Действия с карточкой") : tr("Действия на холсте")}
      ref={ref}
      onContextMenu={(e) => e.preventDefault()}
      onClick={ed.close}
    >
      {card ? (
        <>
          {(card.type === 'media' || card.type === 'file') && (
            <>
              {card.type === 'media' && (
                <button role="menuitem" onClick={() => ed.attachments.view(card)}>
                  <Maximize2 />
                  {tr("Открыть")}
                </button>
              )}
              {canOpen(card.mime) && (
                <button role="menuitem" onClick={() => fileAction(card, 'tab', ed.toast)}>
                  <ExternalLink />
                  {tr("Открыть в новой вкладке")}
                </button>
              )}
              {card.type === 'media' &&
                card.kind === 'image' &&
                navigator.clipboard &&
                typeof ClipboardItem !== 'undefined' && (
                  <button role="menuitem" onClick={() => fileAction(card, 'copy', ed.toast)}>
                    <Image />
                    {tr("Скопировать картинку")}
                  </button>
                )}
              <button role="menuitem" onClick={() => fileAction(card, 'download', ed.toast)}>
                <Download />
                {tr("Скачать")}
              </button>
              <button
                role="menuitem"
                disabled={card.locked}
                onClick={() => ed.attachments.pick(card.type, undefined, card)}
              >
                <Replace />
                {tr("Заменить файл…")}
              </button>
            </>
          )}
          {card.type === 'text' && (
            <button role="menuitem" disabled={card.locked} onClick={() => ed.requestLink(card)}>
              <Link2 />
              {card.graphNode ? tr("Добавить ветку") : tr("Ссылка на доску")}
            </button>
          )}
          <button role="menuitem" disabled={card.locked} onClick={() => ed.editCard(card)}>
            <Pencil />
            {card.type === 'checklist'
              ? tr("Добавить пункт")
              : card.type === 'file'
                ? tr("Переименовать")
                : card.type === 'media'
                  ? tr("Подпись")
                  : tr("Редактировать")}
          </button>
          <button role="menuitem" onClick={() => ed.insert(ed.selected, undefined, true)}>
            <CopyPlus />
            {tr("Дублировать")}<kbd>{keyName('duplicate', keys)}</kbd>
          </button>
          <button role="menuitem" onClick={() => ed.copy()}>
            <Copy />
            {tr("Копировать")}<kbd>{keyName('copy', keys)}</kbd>
          </button>
          <hr />
          <button role="menuitem" disabled={locked} onClick={() => ed.layer(true)}>
            <ArrowUpToLine />
            {tr("Наверх")}
          </button>
          <button role="menuitem" disabled={locked} onClick={() => ed.layer(false)}>
            <ArrowDownToLine />
            {tr("Вниз")}
          </button>
          {!(card.type === 'text' && card.free) && (
            <button role="menuitem" disabled={locked} onClick={() => ed.toggle('collapsed')}>
              {ed.selected.every((c) => c.collapsed) ? (
                <>
                  <ChevronDown />
                  {tr("Развернуть")}
                </>
              ) : (
                <>
                  <ChevronUp />
                  {tr("Свернуть")}
                </>
              )}
            </button>
          )}{' '}
          <button role="menuitem" onClick={() => ed.toggle('locked')}>
            {locked ? (
              <>
                <LockOpen />
                {tr("Разблокировать")}
              </>
            ) : (
              <>
                <Lock />
                {tr("Заблокировать")}
              </>
            )}
          </button>
          <button role="menuitem" disabled={locked} onClick={() => ed.toggle('pinned')}>
            {ed.selected.every((c) => c.pinned) ? (
              <>
                <PinOff />
                {tr("Открепить")}
              </>
            ) : (
              <>
                <Pin />
                {tr("Закрепить")}
              </>
            )}
          </button>
          <hr />
          <button role="menuitem" className="hc-red" disabled={locked} onClick={() => ed.remove()}>
            <Trash2 />
            {tr("Удалить")}<kbd>{keyName('remove', keys)}</kbd>
          </button>
        </>
      ) : (
        <>
          <button role="menuitem" onClick={() => ed.place(point.x, point.y)}>
            <Type />
            {tr("Текст здесь")}
          </button>
          <button role="menuitem" onClick={() => ed.requestLink(undefined, point)}>
            <Link2 />
            {tr("Ссылка на доску")}
          </button>
          <button role="menuitem" onClick={() => ed.add(false, point)}>
            <StickyNote />
            {tr("Новая заметка здесь")}
          </button>
          <button role="menuitem" onClick={() => ed.add(true, point)}>
            <ListChecks />
            {tr("Новый чеклист здесь")}
          </button>
          <button role="menuitem" onClick={() => ed.attachments.pick('auto', point)}>
            <Paperclip />
            {tr("Загрузить файл…")}
          </button>
          <button role="menuitem" disabled={!ed.canPaste} onClick={() => ed.paste(undefined, point)}>
            <Clipboard />
            {tr("Вставить")}<kbd>{keyName('paste', keys)}</kbd>
          </button>
          <hr />
          <button role="menuitem" onClick={() => ed.zoom(0)}>
            <Scan />
            {tr("Вписать всё в экран")}
          </button>
          <button role="menuitem" onClick={() => ed.zoom(1)}>
            <ZoomIn />
            {tr("Масштаб 100%")}
          </button>
          <button
            role="menuitem"
            onClick={() => {
              ed.expand(true);
              ed.setTab("Вид");
            }}
          >
            <Settings2 />
            {tr("Настройки фона")}
          </button>
        </>
      )}
    </div>
  );
}
