import { tr } from '../i18n';
import { usePrefs } from '../stores/preferences';
import { keyName } from '../lib/hotkeys';
import { useLayoutEffect, useRef, useState } from 'react';
import { MousePointer2, Highlighter, Pen, Pencil, Eraser, Check, Palette, ChevronDown } from 'lucide-react';
import type { Editor } from '../hooks/useEditor';
import { names, tools, type Brush, type Drawing } from '../hooks/useTools';
import { Icon } from '../components/UI';
import { Slider } from '../components/Slider';
import { drawStroke } from '../canvas/paint';
const icons = [Highlighter, Pen, Pencil, Eraser];
const palette = [
  '#ffffff',
  '#9aa6bd',
  '#0b0e15',
  '#4f8dff',
  '#35c5e8',
  '#3ecf8e',
  '#a6e22e',
  '#f5c542',
  '#ff9f43',
  '#ff5d5d',
  '#ff6fb5',
  '#8b6cff',
];
export function Sample({ brush, style }: { brush: Brush; style: Drawing[Brush] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 232, 54);
    const points: number[] = [];
    for (let i = 0; i < 101; i++)
      points.push(18 + i * 1.95, 27 + Math.sin(i * 0.155) * 11, 0.72 + Math.sin(i * 0.12) * 0.28);
    drawStroke(ctx, { id: 'sample', tool: brush, ...style, createdAt: 0, points });
  }, [brush, style]);
  return <canvas className="hc-sample" ref={ref} width={464} height={108} />;
}
function Toggle({ title, on, toggle }: { title: string; on: boolean; toggle: () => void }) {
  return (
    <button className="hc-switch" aria-pressed={on} onClick={toggle}>
      {title}
      <i>{on && <Check size={14} />}</i>
    </button>
  );
}
export function DrawTab({ ed }: { ed: Editor }) {
  const keys = usePrefs((p) => p.hotkeys);
  const { tool, settings: s, configure } = ed;
  const [last, remember] = useState<Brush>('marker');
  const brush = tool === 'cursor' || tool === 'text' || tool === 'eraser' ? last : tool;
  const style = s[brush];
  const line = s.line;
  const change = (patch: Partial<typeof style>) => configure({ [brush]: { ...style, ...patch } });
  const changeLine = (patch: Partial<typeof line>) => configure({ line: { ...line, ...patch } });
  const color = (value: string) =>
    configure({
      [brush]: { ...style, color: value },
      recent: [value, ...s.recent.filter((a) => a !== value)].slice(0, 5),
    });
  const end = ed.history.endGroup;
  return (
    <>
      <div className="hc-row hc-brushes">
        <Icon
          title={(tr("Курсор") + " ") + keyName('cursor', keys)}
          aria-pressed={tool === 'cursor'}
          onClick={() => ed.activate('cursor')}
        >
          <MousePointer2 />
        </Icon>
        {tools.map((key, i) => {
          const I = icons[i];
          return (
            <Icon
              key={key}
              title={names[key] + ' ' + keyName(key, keys)}
              aria-pressed={key === tool}
              onClick={() => {
                if (key !== 'eraser') remember(key);
                ed.activate(key === tool ? 'cursor' : key);
              }}
            >
              <I />
            </Icon>
          );
        })}
      </div>
      {tool === 'eraser' ? (
        <div className="hc-options">
          <Slider
            label={tr("Радиус ластика")}
            value={s.radius}
            unit=" px"
            min={4}
            max={24}
            change={(radius) => configure({ radius })}
            end={end}
          />
          <p>{tr("Коснись линии или штриха, чтобы стереть целиком.")}</p>
        </div>
      ) : (
        <>
          <div className="hc-row hc-brush-title">
            {names[brush]}
            <button onClick={() => ed.activate(brush)} disabled={tool === brush}>
              {tool === brush ? tr("Выбран") : tr("Выбрать")}
            </button>
          </div>
          <div className="hc-inks">
            {palette.map((value) => (
              <button
                key={value}
                aria-label={(tr("Цвет") + " ") + value}
                title={value}
                aria-pressed={value === style.color}
                style={{ background: value }}
                onClick={() => color(value)}
              />
            ))}
          </div>
          <div className="hc-row hc-recent">
            <label title={tr("Свой цвет")}>
              <Palette size={15} />
              {style.color.toUpperCase()}
              <input
                type="color"
                aria-label={tr("Свой цвет")}
                value={style.color}
                onChange={(e) => change({ color: e.target.value })}
                onBlur={(e) => color(e.target.value)}
              />
            </label>
            {s.recent.map((v) => (
              <button key={v} aria-label={(tr("Недавний цвет") + " ") + v} title={v} style={{ background: v }} onClick={() => color(v)} />
            ))}
          </div>
          <div className="hc-options hc-draw-settings">
            <Slider
              label={tr("Толщина")}
              unit=" px"
              value={style.width}
              min={brush === 'marker' ? 2 : 1}
              max={brush === 'marker' ? 24 : brush === 'pen' ? 12 : 10}
              change={(width) => change({ width })}
              end={end}
            />
            <Slider
              label={tr("Непрозрачность")}
              unit="%"
              value={style.opacity * 100}
              min={0}
              max={100}
              change={(v) => change({ opacity: v / 100 })}
              end={end}
            />
            <Slider
              label={tr("Плотность")}
              unit="%"
              value={style.density * 100}
              min={0}
              max={100}
              change={(v) => change({ density: v / 100 })}
              end={end}
            />
            <Sample brush={brush} style={style} />
          </div>
        </>
      )}
      <details className="hc-line-options">
        <summary>
          {tr("Линии и стрелки · ПКМ")} <ChevronDown size={15} />
        </summary>
        <Toggle title={tr("Стрелка на конце")} on={line.arrow} toggle={() => changeLine({ arrow: !line.arrow })} />
        <div className="hc-options">
          <label className="hc-row">
            {tr("Цвет линии")}
            <input type="color" value={line.color} onChange={(e) => changeLine({ color: e.target.value })} />
          </label>
          <Slider
            label={tr("Толщина линии")}
            value={line.width}
            min={0.5}
            max={6}
            step={0.5}
            change={(width) => changeLine({ width })}
            end={end}
          />
          <Slider
            label={tr("Видимость")}
            unit="%"
            value={line.opacity * 100}
            min={0}
            max={100}
            change={(v) => changeLine({ opacity: v / 100 })}
            end={end}
          />
        </div>
      </details>
      <Toggle title={tr("Рисовать поверх карточек")} on={s.over} toggle={() => configure({ over: !s.over })} />
      <Toggle
        title={tr("Учитывать нажим пера")}
        on={s.pressure}
        toggle={() => configure({ pressure: !s.pressure })}
      />
    </>
  );
}
