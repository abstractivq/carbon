import { language, tr } from '../i18n';
import { useState } from 'react';
import { ArrowLeft, Palette, MousePointer2, Keyboard, RotateCcw, Check } from 'lucide-react';
import { changePrefs, defaults, flushPreferences, usePrefs } from '../stores/preferences';
import { flushPreviews, save, update, useBoards } from '../stores/boardStore';
import { background } from '../lib/appearance';
import { Slider } from '../components/Slider';
import { Shortcuts } from '../components/Shortcuts';
import { DataSection } from './DataSection';
import type { BoardBackground } from '../types/board';

const sections = [
  [tr("Внешний вид"), Palette],
  [tr("Холст и управление"), MousePointer2],
  [tr("Клавиши"), Keyboard],
] as const;
function Toggle({ title, on, change }: { title: string; on: boolean; change: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} className="pref-toggle" onClick={() => change(!on)}>
      {title}
      <i />
    </button>
  );
}
function Color({ title, value, change }: { title: string; value: string; change: (v: string) => void }) {
  const [draft, set] = useState<string>();
  return (
    <label className="pref-color">
      {title}
      <input type="color" aria-label={title} value={value} onChange={(e) => change(e.target.value)} />
      <input
        aria-label={title + ' HEX'}
        value={draft ?? value.toUpperCase()}
        maxLength={7}
        spellCheck={false}
        onChange={(e) => {
          const v = e.target.value;
          set(v);
          if (/^#?[0-9a-f]{6}$/i.test(v)) change(v.startsWith('#') ? v : '#' + v);
        }}
        onBlur={() => set(undefined)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </label>
  );
}
function Range(props: Omit<React.ComponentProps<typeof Slider>, 'end'>) {
  return <Slider {...props} end={() => {}} />;
}
function Reset({ reset, label = tr("Сбросить раздел") }: { reset: () => void; label?: string }) {
  return (
    <button className="pref-reset" onClick={reset}>
      <RotateCcw size={14} />
      {label}
    </button>
  );
}
function Appearance({ boardId }: { boardId?: string }) {
  async function switchLanguage(next: 'en' | 'ru') {
    if (next === language) return;
    flushPreviews();
    await save();
    if (useBoards.getState().status !== 'saved') return;
    flushPreferences();
    localStorage.setItem('carbon:language', next);
    location.reload();
  }
  const p = usePrefs();
  const board = useBoards((s) => s.boards.find((b) => b.id === boardId));
  const bg = board?.background ?? p.background;
  function apply(patch: Partial<BoardBackground>) {
    const background = { ...bg, ...patch };
    changePrefs({ background });
    if (board) update({ ...board, background });
  }
  return (
    <>
      <h3>{language === 'en' ? 'Language' : 'Язык'}</h3>
      <div className="pref-segment">
        <button lang="en" aria-pressed={language === 'en'} onClick={() => switchLanguage('en')}>English</button>
        <button lang="ru" aria-pressed={language === 'ru'} onClick={() => switchLanguage('ru')}>Русский</button>
      </div>
      <p>
        {board
          ? tr("Фон для доски «") + board.title + tr("» и новых холстов.")
          : tr("Фон для новых холстов. Открой настройки с доски, чтобы изменить её фон.")}
      </p>
      <div className="pref-preview" style={background(bg)}>
        <div>
          {tr("Идея")}<span>{tr("Сделать набросок")}</span>
        </div>
        <div>
          {tr("План")}
          <span>
            <Check size={12} /> {tr("Первый шаг")}
          </span>
        </div>
      </div>
      <div className="pref-choice">
        {(['dots', 'grid', 'plain', 'noise'] as const).map((kind, i) => (
          <button key={kind} aria-pressed={kind === bg.kind} onClick={() => apply({ kind })}>
            <i style={background({ ...bg, kind, step: 16 })} />
            {[tr("Точки"), tr("Клетка"), tr("Чистый"), tr("Шум")][i]}
          </button>
        ))}
      </div>
      <Color title={tr("Цвет холста")} value={bg.bg} change={(v) => apply({ bg: v })} />
      <Color title={tr("Цвет сетки")} value={bg.accent} change={(v) => apply({ accent: v })} />
      <Range
        label={tr("Шаг сетки")}
        value={bg.step}
        min={16}
        max={64}
        unit=" px"
        change={(step) => apply({ step })}
      />
      <Range
        label={tr("Яркость сетки")}
        value={bg.opacity * 100}
        min={0}
        max={20}
        unit="%"
        change={(v) => apply({ opacity: v / 100 })}
      />
      <Toggle
        title={tr("Показывать даты на карточках")}
        on={p.showDates}
        change={(showDates) => changePrefs({ showDates })}
      />
      <h3>{tr("Тема интерфейса")}</h3>
      <div className="pref-segment">
        {(['dark', 'light'] as const).map((theme) => (
          <button key={theme} aria-pressed={p.theme === theme} onClick={() => changePrefs({ theme })}>
            {theme === 'dark' ? tr("Тёмная") : tr("Светлая")}
          </button>
        ))}
      </div>
      <h3>{tr("Фон главной")}</h3>
      <div className="pref-choice">
        {(['twilight', 'coal', 'dots'] as const).map((home, i) => (
          <button key={home} aria-pressed={home === p.home} onClick={() => changePrefs({ home })}>
            <i className={'pref-' + home} />
            {[tr("Сумерки"), tr("Уголь"), tr("Точки")][i]}
          </button>
        ))}
      </div>
      <p>{tr("Этот фон меняется отдельно от фона холста.")}</p>
      <Reset
        reset={() => {
          apply(defaults.background);
          changePrefs({ theme: 'dark', showDates: true, home: 'twilight' });
        }}
      />
    </>
  );
}
const controls = {
  cursor: tr("Приближать к курсору"),
  wheelPan: tr("Панорама колёсиком"),
  inertia: tr("Скольжение камеры"),
  graphSnap: tr("Автопривязка линий к узлам графа"),
  objectSnap: tr("Автопривязка линий к другим объектам"),
  magnet: tr("Магнит к краям карточек"),
  grid: tr("Привязка к сетке 8 px"),
  hint: tr("Подсказка на пустой доске"),
  minimap: tr("Мини-карта"),
};
function CanvasSettings() {
  const p = usePrefs();
  return (
    <>
      <h3>{tr("Навигация")}</h3>
      <Range
        label={tr("Скорость масштаба")}
        value={p.speed}
        unit="×"
        min={0.5}
        max={2}
        step={0.1}
        change={(speed) => changePrefs({ speed })}
      />
      {(Object.keys(controls) as (keyof typeof controls)[]).map((k) => (
        <Toggle key={k} title={controls[k]} on={p[k]} change={(v) => changePrefs({ [k]: v })} />
      ))}
      {p.wheelPan && <p>{tr("Для масштаба удерживай Ctrl при прокрутке.")}</p>}
      <Reset
        reset={() =>
          changePrefs({
            speed: 1,
            cursor: true,
            wheelPan: false,
            magnet: true,
            graphSnap: true,
            objectSnap: true,
            inertia: true,
            grid: false,
            hint: true,
            minimap: false,
          })
        }
      />
    </>
  );
}
export function Settings({ back, boardId, backup }: { back: string; boardId?: string; backup: boolean }) {
  const [section, go] = useState(0);
  if (backup)
    return (
      <main className="pref">
        <header>
          <a
            href={back || '#/settings'}
            onClick={(e) => {
              if (back) {
                e.preventDefault();
                history.back();
              }
            }}
          >
            <ArrowLeft />
            {tr("Назад")}
          </a>
          <h1>{tr("Резервные копии")}</h1>
        </header>
        <section className="hc-backup">
          <DataSection />
        </section>
      </main>
    );
  return (
    <main className="pref">
      <header>
        <a
          href={back || '#/'}
          onClick={(e) => {
            if (back && (!boardId || useBoards.getState().boards.some((b) => b.id === boardId))) {
              e.preventDefault();
              history.back();
            } else if (boardId) {
              e.preventDefault();
              location.hash = '#/';
            }
          }}
        >
          <ArrowLeft />
          {tr("Назад")}
        </a>
        <h1>{tr("Настройки")}</h1>
      </header>
      <div className="pref-layout">
        <aside>
          {sections.map(([title, I], i) => (
            <button
              key={title}
              aria-pressed={i === section}
              onClick={() => {
                go(i);
                window.scrollTo(0, 0);
              }}
            >
              <I />
              {title}
            </button>
          ))}
          <a className="hc-backup-link" href="#/backup">{tr("Резервные копии")}</a>
        </aside>
        <section key={section}>
          <h2>{sections[section][0]}</h2>
          {section === 0 ? (
            <Appearance boardId={boardId} />
          ) : section === 1 ? (
            <CanvasSettings />
          ) : (
            <Shortcuts />
          )}
        </section>
      </div>
    </main>
  );
}
