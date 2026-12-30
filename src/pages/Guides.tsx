import { language, tr } from '../i18n';
import { importBoardJson } from '../lib/export';
import { useEffect, useState, useRef } from 'react';
import { Search, MessageCircle, CopyPlus, Star, X, Check, ChevronDown } from 'lucide-react';
import { useGuides, like, notify, refreshGuides } from '../stores/guides';
import { Menu, Icon } from '../components/UI';
import type { Publication } from '../types/board';

export function count(n: number, forms: string[]) {
  const form = new Intl.PluralRules(language).select(n);
  return n + ' ' + forms[form === 'one' ? 0 : form === 'few' ? 1 : 2];
}
export const guideCount = (n: number) => count(n, [tr("публикация"), tr("публикации"), tr("публикаций")]);
export function Author({ value }: { value: { authorName: string; authorAvatar: string } }) {
  return (
    <span className="hc-author">
      <i>{value.authorAvatar || value.authorName[0]}</i>
      {value.authorName}
    </span>
  );
}
export function removeTile(button: HTMLElement, action: () => void) {
  const tile = button.closest('article');
  if (location.hash !== '#/favorites' || !tile || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    action();
    return;
  }
  tile.inert = true;
  const fade = tile.animate(
    [
      { opacity: 1, scale: '1' },
      { opacity: 0, scale: '.95' },
    ],
    { duration: 145, easing: 'ease-out' },
  );
  fade.onfinish = () => {
    tile.inert = false;
    action();
  };
}
export function PublicationStar({ p }: { p: Publication }) {
  return (
    <Icon
      className="hc-star"
      aria-pressed={p.liked}
      title={p.liked ? tr("Убрать публикацию из избранного") : tr("В избранное")}
      onClick={(e) => removeTile(e.currentTarget, () => like(p))}
    >
      <Star fill={p.liked ? 'currentColor' : 'none'} />
    </Icon>
  );
}
export function GuideGrid({ items }: { items: Publication[] }) {
  return (
    <div className="hc-grid">
      {items.map((p) => (
        <article key={p.id} className="hc-publication">
          <a href={'#/guides/' + p.id} aria-label={p.title}>
            <div className="hc-preview">
              {p.previewDataUrl ? <img alt="" src={p.previewDataUrl} /> : <span>{tr("Пустой холст")}</span>}
            </div>
            <strong title={p.title}>{p.title}</strong>
          </a>
          {p.isMine && <span className="hc-badge">{tr("Твоя")}</span>}
          <PublicationStar p={p} />
          <div className="hc-meta">
            <Author value={p} />
            <time>
              {new Date(p.publishedAt)
                .toLocaleDateString(language, { day: 'numeric', month: 'short' })
                .replace('.', '')}
            </time>
            <CopyPlus size={14} />
            {p.savesCount}
            <MessageCircle size={14} />
            {p.commentsCount}
          </div>
        </article>
      ))}
    </div>
  );
}
const sorts = { popular: tr("Популярные"), recent: tr("Новые"), name: tr("По названию") };
function Sort({ value, choose }: { value: keyof typeof sorts; choose: (s: keyof typeof sorts) => void }) {
  const [open, show] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) show(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div
      className="hc-sort"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') show(false);
      }}
    >
      <button title={tr("Сортировка")} aria-haspopup="menu" aria-expanded={open} onClick={() => show(!open)}>
        {sorts[value]}
        <ChevronDown size={15} />
      </button>
      {open && (
        <Menu label={tr("Сортировка")}>
          {(Object.keys(sorts) as (keyof typeof sorts)[]).map((k) => (
            <button
              key={k}
              role="menuitemradio"
              aria-checked={k === value}
              onClick={() => {
                choose(k);
                show(false);
              }}
            >
              {sorts[k]}
              {value === k && <Check size={15} />}
            </button>
          ))}
        </Menu>
      )}
    </div>
  );
}
export function Guides() {
  useEffect(() => { void refreshGuides(); }, []);
  const list = useGuides((s) => s.list);
  const [query, input] = useState(''),
    [search, set] = useState(''),
    [order, sort] = useState<keyof typeof sorts>('popular');
  useEffect(() => {
    const t = setTimeout(() => set(query.trim().toLowerCase()), 120);
    return () => clearTimeout(t);
  }, [query]);
  const score = (p: Publication) => p.savesCount + p.commentsCount * 2 + Number(p.liked);
  const items = list
    .filter((p) => [p.title, ...p.tags].some((t) => t.toLowerCase().includes(search)))
    .sort((a, b) =>
      order === 'popular'
        ? score(b) - score(a)
        : order === 'recent'
          ? b.publishedAt - a.publishedAt
          : a.title.localeCompare(b.title, language),
    );
  return (
    <section>
      <div className="hc-library-head">
        <h1>{tr("Библиотека")}</h1>
        <a href="#/favorites">
          <Star />
          {tr("Избранное")}
        </a>
      </div>
      <button className="pref-action" onClick={() => importBoardJson(() => notify(tr("Не удалось открыть доску")))}>{tr("Импорт доски из JSON")}</button>
      <div className="hc-filters">
        <label>
          <Search />
          <input
            placeholder={tr("Поиск по названию…")}
            aria-label={tr("Поиск по библиотеке")}
            value={query}
            onChange={(e) => input(e.target.value)}
          />
          {query && (
            <Icon title={tr("Очистить")} onClick={() => input('')}>
              <X />
            </Icon>
          )}
        </label>
        <span>{guideCount(items.length)}</span>
        <Sort value={order} choose={sort} />
      </div>
      <GuideGrid items={items} />
      {!items.length && (
        <p className="hc-none">
          {search ? (
            <>
              {tr("Ничего не нашлось по «")}{query}» <button onClick={() => input('')}>{tr("Сбросить")}</button>
            </>
          ) : (
            tr("Публикаций пока нет. Опубликуй свою доску.")
          )}
        </p>
      )}
    </section>
  );
}
