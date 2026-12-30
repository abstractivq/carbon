import { tr } from '../i18n';
import { Scan, Check } from 'lucide-react';
import type { Editor } from '../hooks/useEditor';
import { background } from '../lib/appearance';
import type { BoardBackground } from '../types/board';
import { Slider } from '../components/Slider';
export function View({ ed }: { ed: Editor }) {
  const bg = ed.b.background;
  const change = (patch: Partial<BoardBackground>, key?: string) =>
    ed.history.commit({ background: { ...ed.history.current().background, ...patch } }, tr("Фон холста"), key);
  return (
    <>
      <div className="hc-presets">
        {(['dots', 'grid', 'plain', 'noise'] as const).map((kind, i) => (
          <button key={kind} aria-pressed={bg.kind === kind} onClick={() => change({ kind })}>
            <i style={background({ ...bg, kind, step: 16 }, 0.6)} />
            {[tr("Точки"), tr("Клетка"), tr("Чистый"), tr("Шум")][i]}
          </button>
        ))}
      </div>
      <div className="hc-options">
        <label className="hc-row">
          {tr("Фон")}
          <input type="color" value={bg.bg} onChange={(e) => change({ bg: e.target.value }, 'bg')} />
        </label>
        {['grid', 'dots'].includes(bg.kind) && (
          <>
            <label className="hc-row">
              {tr("Сетка")}
              <input
                type="color"
                value={bg.accent}
                onChange={(e) => change({ accent: e.target.value }, 'accent')}
              />
            </label>
            <Slider
              label={tr("Шаг")}
              min={16}
              max={64}
              value={bg.step}
              end={ed.history.endGroup}
              change={(step) => change({ step }, 'gesture-step')}
            />
            <Slider
              label={tr("Яркость")}
              min={0}
              max={20}
              value={bg.opacity * 100}
              unit="%"
              end={ed.history.endGroup}
              change={(v) => change({ opacity: v / 100 }, 'gesture-light')}
            />
          </>
        )}
      </div>
      <div className="hc-row">
        <button onClick={() => ed.zoom(0)}>
          <Scan />
          {tr("Вписать всё")}
        </button>
        <button onClick={() => ed.zoom(1)}>100%</button>
      </div>
      <button
        className="hc-switch"
        aria-pressed={ed.settings.over}
        onClick={() => ed.configure({ over: !ed.settings.over })}
      >
        {tr("Рисовать поверх карточек")}<i>{ed.settings.over && <Check size={14} />}</i>
      </button>
      {(
        [
          ['grid', tr("Привязка к сетке 8 px"), ed.setGrid],
          ['magnet', tr("Магнит к краям"), ed.setMagnet],
        ] as const
      ).map(([key, title, set]) => (
        <button
          key={key}
          className="hc-switch"
          aria-pressed={ed[key]}
          onClick={() => {
            set(!ed[key]);
          }}
        >
          {title}
          <i>{ed[key] && <Check size={14} />}</i>
        </button>
      ))}
    </>
  );
}
