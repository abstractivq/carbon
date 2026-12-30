import { tr } from '../i18n';
import { useLayoutEffect, useRef } from 'react';
import iro from '@jaames/iro';
import type { Editor } from '../hooks/useEditor';
import type { TextCardData } from '../types/board';

export function TextColor({ ed, card }: { ed: Editor; card: TextCardData }) {
  const host = useRef<HTMLDivElement>(null);
  const picker = useRef<iro.ColorPicker | null>(null);
  const fallback = card.free && card.tinted
    ? getComputedStyle(document.documentElement).getPropertyValue('--card-' + card.color).trim()
    : '#eeeeee';
  const hex = card.textColor ?? fallback;
  const change = (textColor: string) => ed.patch({ textColor }, tr("Цвет текста"), 'gesture-rgb-' + card.id);
  const events = useRef({ change, end: ed.history.endGroup });
  useLayoutEffect(() => { events.current = { change, end: ed.history.endGroup }; });
  useLayoutEffect(() => {
    const el = host.current!;
    const wheel = iro.ColorPicker(el, { width: 122, sliderSize: 11, handleRadius: 6, margin: 8, color: hex });
    picker.current = wheel;
    const input = (color: iro.Color) => events.current.change(color.hexString);
    const end = () => events.current.end();
    wheel.on('input:change', input);
    wheel.on('input:end', end);
    return () => {
      wheel.off('input:change', input);
      wheel.off('input:end', end);
      el.replaceChildren();
      picker.current = null;
    };
  }, [card.id]);
  useLayoutEffect(() => {
    const wheel = picker.current!;
    if (wheel.color.hexString !== hex.toLowerCase()) wheel.color.hexString = hex;
  }, [hex]);
  return (
    <div className="hc-rgb">
      <div ref={host} aria-label={tr("Цветовой круг")} role="group" />
      <div>
        {['R', 'G', 'B'].map((key, i) => {
          const pos = 1 + i * 2;
          return <label key={key}>{key}
            <input type="number" min={0} max={255} aria-label={key}
              value={parseInt(hex.slice(pos, pos + 2), 16)}
              onFocus={e => e.currentTarget.select()}
              onBlur={ed.history.endGroup}
              onChange={e => {
                const n = Math.round(Math.max(0, Math.min(255, Number(e.target.value))));
                change(hex.slice(0, pos) + n.toString(16).padStart(2, '0') + hex.slice(pos + 2));
              }} />
          </label>;
        })}
        <button type="button" onClick={() => ed.patch({ textColor: undefined, ...(card.free ? { tinted: false } : {}) }, tr("Сброс цвета"))}>{tr("Сбросить")}</button>
      </div>
    </div>
  );
}
