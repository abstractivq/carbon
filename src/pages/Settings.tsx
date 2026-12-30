import { useState } from 'react';
import { ArrowLeft, Palette, MousePointer2, Keyboard, RotateCcw, Check } from 'lucide-react';
import { changePrefs, defaults, usePrefs } from '../stores/preferences';
import { update, useBoards } from '../stores/boardStore';
import { background } from '../lib/appearance';
import { Slider } from '../components/Slider';
import { Shortcuts } from '../components/Shortcuts';
import { DataSection } from './DataSection';
import type { BoardBackground } from '../types/board';

const sections = [
  ['Внешний вид', Palette],
  ['Холст и управление', MousePointer2],
  ['Клавиши', Keyboard],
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
function Reset({ reset, label = 'Сбросить раздел' }: { reset: () => void; label?: string }) {
  return (
    <button className="pref-reset" onClick={reset}>
      <RotateCcw size={14} />
      {label}
    </button>
  );
}
function Appearance({ boardId }: { boardId?: string }) {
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
      <p>
        {board
          ? 'Фон для доски «' + board.title + '» и новых холстов.'
          : 'Фон для новых холстов. Открой настройки с доски, чтобы изменить её фон.'}
      </p>
      <div className="pref-preview" style={background(bg)}>
        <div>
          Идея<span>Сделать набросок</span>
        </div>
        <div>
          План
          <span>
            <Check size={12} /> Первый шаг
          </span>
        </div>
      </div>
      <div className="pref-choice">
        {(['dots', 'grid', 'plain', 'noise'] as const).map((kind, i) => (
          <button key={kind} aria-pressed={kind === bg.kind} onClick={() => apply({ kind })}>
            <i style={background({ ...bg, kind, step: 16 })} />
            {['Точки', 'Клетка', 'Чистый', 'Шум'][i]}
          </button>
        ))}
      </div>
      <Color title="Цвет холста" value={bg.bg} change={(v) => apply({ bg: v })} />
      <Color title="Цвет сетки" value={bg.accent} change={(v) => apply({ accent: v })} />
      <Range
        label="Шаг сетки"
        value={bg.step}
        min={16}
        max={64}
        unit=" px"
        change={(step) => apply({ step })}
      />
      <Range
        label="Яркость сетки"
        value={bg.opacity * 100}
        min={0}
        max={20}
        unit="%"
        change={(v) => apply({ opacity: v / 100 })}
      />
      <Toggle
        title="Показывать даты на карточках"
        on={p.showDates}
        change={(showDates) => changePrefs({ showDates })}
      />
      <h3>Тема интерфейса</h3>
      <div className="pref-segment">
        {(['dark', 'light'] as const).map((theme) => (
          <button key={theme} aria-pressed={p.theme === theme} onClick={() => changePrefs({ theme })}>
            {theme === 'dark' ? 'Тёмная' : 'Светлая'}
          </button>
        ))}
      </div>
      <h3>Фон главной</h3>
      <div className="pref-choice">
        {(['twilight', 'coal', 'dots'] as const).map((home, i) => (
          <button key={home} aria-pressed={home === p.home} onClick={() => changePrefs({ home })}>
            <i className={'pref-' + home} />
            {['Сумерки', 'Уголь', 'Точки'][i]}
          </button>
        ))}
      </div>
      <p>Этот фон меняется отдельно от фона холста.</p>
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
  cursor: 'Приближать к курсору',
  wheelPan: 'Панорама колёсиком',
  inertia: 'Скольжение камеры',
  graphSnap: 'Автопривязка линий к узлам графа',
  magnet: 'Магнит к краям карточек',
  grid: 'Привязка к сетке 8 px',
  hint: 'Подсказка на пустой доске',
  minimap: 'Мини-карта',
};
function CanvasSettings() {
  const p = usePrefs();
  return (
    <>
      <h3>Навигация</h3>
      <Range
        label="Скорость масштаба"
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
      {p.wheelPan && <p>Для масштаба удерживай Ctrl при прокрутке.</p>}
      <Reset
        reset={() =>
          changePrefs({
            speed: 1,
            cursor: true,
            wheelPan: false,
            magnet: true,
            graphSnap: true,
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
            Назад
          </a>
          <h1>Резервные копии</h1>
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
          Назад
        </a>
        <h1>Настройки</h1>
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
          <a className="hc-backup-link" href="#/backup">Резервные копии</a>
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
