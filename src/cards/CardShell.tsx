import { language, tr } from '../i18n';
import { AttachmentBody } from './Attachment';
import { canOpen, fileAction } from '../lib/attachments';
import { Pin, Lock } from 'lucide-react';
import type { Card } from '../types/board';
import { BoardInput, LinkedText } from './BoardLinks';
import type { Editor } from '../hooks/useEditor';

import { cardStyle, textStyle } from '../lib/appearance';
import { FreeText } from './FreeText';
import { Checklist } from './Checklist';

export function CardShell({ card: c, z, ed }: { card: Card; z: number; ed: Editor }) {
  const attachment = c.type === 'file' || c.type === 'media';
  const active = ed.ids.includes(c.id),
    field = active && ed.ids.length === 1 ? ed.field : '';
  if (c.type === 'text' && c.free)
    return (
      <FreeText ed={ed} c={c} z={z} active={active} editing={field === 'text' || ed.caret?.id === c.id} />
    );
  const props = (key: 'title' | 'text') => ({
    autoFocus: true,
    value: key === 'title' && !attachment ? c.title : c.type === 'text' ? c.text : '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      ed.change({ ...c, [key]: e.target.value }, key === 'title' ? tr("Заголовок") : tr("Текст"), key + c.id),
    onBlur: () => ed.edit(),
  });
  const done = c.type === 'checklist' ? c.items.filter((i) => i.done).length : 0;
  const style = c.type === 'text' ? textStyle(c) : {};
  return (
    <div
      data-card={c.id}
      data-tone={c.color}
      className={
        'hc-card' +
        (attachment ? ' hc-attachment' : '') +
        (active ? ' hc-selected' : '') +
        (c.collapsed ? ' hc-fold' : '') +
        (c.locked ? ' hc-locked' : '')
      }
      style={{
        ...cardStyle(c),
        transform: 'translate(' + c.x + 'px,' + c.y + 'px)',
        width: c.w,
        height: c.h,
        zIndex: z,
      }}
      onDoubleClick={(e) => {
        const target = e.target as HTMLElement;
        if (ed.readOnly && (!attachment || target.closest('.hc-caption'))) return;
        if (ed.tool !== 'cursor' || target.closest('button,input,textarea,.hc-size')) return;
        if (attachment) {
          if (target.closest('.hc-caption')) ed.editCard(c);
          else if (c.type === 'file') void fileAction(c, canOpen(c.mime) ? 'tab' : 'download', ed.toast);
          else if (c.kind === 'image') ed.attachments.view(c);
          else if (c.collapsed) ed.attachments.view(c);
          return;
        }
        if (c.locked) {
          ed.toast(tr("Карточка заблокирована"));
          return;
        }
        if (c.type === 'text') ed.expand(true);
        ed.choose(
          [c.id],
          target.closest('.hc-title') || c.collapsed || c.type === 'checklist' ? 'title' : 'text',
        );
      }}
    >
      {!ed.readOnly && c.type !== 'media' && <div className="hc-handle" />}
      {attachment ? (
        <AttachmentBody c={c} ed={ed} field={field} />
      ) : (
        <div
          className="hc-title"
          style={{
            ...style,
            fontWeight: 600,
            fontSize: c.type === 'text' ? Math.max(14, c.fontSize + 1) : 15,
          }}
        >
          {field === 'title' ? (
            <input
              {...props('title')}
              aria-label={tr("Заголовок")}
              placeholder={tr("Название")}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  ed.edit(c.type === 'text' && !c.collapsed ? 'text' : '');
                }
              }}
            />
          ) : (
            <b>{c.title || <span>{tr("Название")}</span>}</b>
          )}
          {c.type === 'checklist' && c.items.length > 0 && (
            <small className={done === c.items.length ? 'hc-done' : ''}>
              {done === c.items.length ? tr("Готово ✓") : done + '/' + c.items.length}
            </small>
          )}
          {c.pinned && <Pin size={14} />}
          {c.locked && <Lock size={14} />}
        </div>
      )}
      {!attachment && !c.collapsed && (
        <>
          {c.type === 'checklist' ? (
            <Checklist card={ed.readOnly ? { ...c, locked: true } : c} ed={ed} field={field} />
          ) : field === 'text' ? (
            <BoardInput
              ed={ed}
              c={c}
              style={style}
              {...props('text')}
              aria-label={tr("Текст")}
              placeholder={tr("Напиши что-нибудь…")}
            />
          ) : (
            <div className="hc-copy" style={style}>
              {c.text.includes('[[') ? <LinkedText ed={ed} c={c} /> : c.text || tr("Напиши что-нибудь…")}
            </div>
          )}
          <small>
            {new Date(c.createdAt)
              .toLocaleDateString(language, { day: 'numeric', month: 'short' })
              .replace('.', '')}
            {c.updatedAt - c.createdAt > 1000 && Date.now() - c.updatedAt < 60000 ? (" " + tr("· изм. только что")) : ''}
          </small>
        </>
      )}
    </div>
  );
}
