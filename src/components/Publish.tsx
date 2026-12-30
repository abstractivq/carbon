import { tr } from '../i18n';
import { useState } from 'react';
import { BookUp, BookMinus, X, SquarePen } from 'lucide-react';
import { Dialog, Icon } from './UI';
import { useGuides, present, dismiss, publish, removePublication } from '../stores/guides';
import type { Board } from '../types/board';
export function PublishMenu({ board, details = false }: { board: Board; details?: boolean }) {
  const pub = useGuides((s) => s.list.find((g) => g.sourceBoardId === board.id));
  return (
    <>
      <button role="menuitem" onClick={() => present(board)}>
        <BookUp />
        {pub ? tr("Обновить публикацию") : tr("Опубликовать в библиотеке…")}
      </button>
      {pub && (
        <>
          {details && (
            <button role="menuitem" onClick={() => present(board, 'edit')}>
              <SquarePen />
              {tr("Редактировать описание")}
            </button>
          )}
          <button role="menuitem" onClick={() => present(board, 'remove')}>
            <BookMinus />
            {tr("Снять с публикации")}
          </button>
        </>
      )}
    </>
  );
}
export function PublishDialog() {
  const modal = useGuides((s) => s.modal)!;
  const { board, publication: p, mode } = modal;
  const [title, name] = useState(p?.title ?? board.title),
    [description, describe] = useState(p?.description ?? ''),
    [tags, change] = useState(p?.tags ?? []),
    [tag, type] = useState('');
  const [busy, wait] = useState(false),
    [error, fail] = useState('');
  function collect() {
    const v = tag.trim().slice(0, 16);
    return v && !tags.includes(v) ? [...tags, v].slice(0, 5) : tags;
  }
  const remove = mode === 'remove';
  const caption = remove
    ? tr("Снять с публикации")
    : mode === 'edit'
      ? tr("Сохранить")
      : p
        ? tr("Обновить публикацию")
        : tr("Опубликовать");
  async function submit() {
    wait(true);
    try {
      if (remove && p) {
        await removePublication(p.id);
        if (location.hash === '#/guides/' + p.id) location.hash = '#/guides';
      } else await publish(modal, title.trim(), description.trim(), collect());
      dismiss();
    } catch (e) {
      fail(e instanceof Error ? e.message : tr("Не удалось сохранить изменения"));
      wait(false);
    }
  }
  return (
    <Dialog
      title={
        remove
          ? tr("Убрать доску из библиотеки?")
          : p
            ? caption === tr("Сохранить")
              ? tr("Редактировать описание")
              : caption
            : tr("Опубликовать доску")
      }
      close={() => {
        if (!busy) dismiss();
      }}
    >
      {remove ? (
        <p>{tr("Доска «")}{p?.title}{tr("» и комментарии исчезнут. Исходная доска останется в проектах.")}</p>
      ) : (
        <div className="hc-publish">
          <label>
            {tr("Название")}
            <input autoFocus maxLength={100} value={title} onChange={(e) => name(e.target.value)} />
          </label>
          <label>
            {tr("Описание")} <small>{description.length} / 300</small>
            <textarea
              maxLength={300}
              rows={3}
              value={description}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
          <label>
            {tr("Теги")} <small>{tags.length} / 5</small>
            <input
              value={tag}
              maxLength={16}
              placeholder={tr("Добавь тег и нажми Enter")}
              disabled={tags.length >= 5}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  change(collect());
                  type('');
                }
              }}
            />
          </label>
          {!!tags.length && (
            <div>
              {tags.map((t) => (
                <button key={t} onClick={() => change(tags.filter((s) => t !== s))}>
                  {t}
                  <X size={14} />
                </button>
              ))}
            </div>
          )}
          {mode !== 'edit' && (
            <p>
              {tr("Доску увидят все пользователи сервера. Лимит 1 МБ, без файлов и медиа. После правок на холсте обнови публикацию вручную.")}
            </p>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button disabled={busy} onClick={dismiss}>
          {tr("Отмена")}
        </button>
        <button
          disabled={busy || (!remove && !title.trim())}
          className={remove ? 'hc-danger' : 'hc-primary'}
          onClick={submit}
        >
          {caption}
        </button>
      </footer>
    </Dialog>
  );
}
export function GuideFeedback() {
  const { modal, notice } = useGuides();
  return (
    <>
      {modal && <PublishDialog />}
      {notice && (
        <div className="hc-toast hc-notice" role="status">
          {notice.text}
          {notice.action && (
            <button
              onClick={() => {
                useGuides.setState({ notice: undefined });
                notice.action?.();
              }}
            >
              {notice.label}
            </button>
          )}
          <Icon title={tr("Закрыть уведомление")} onClick={() => useGuides.setState({ notice: undefined })}>
            <X size={14} />
          </Icon>
        </div>
      )}
    </>
  );
}
