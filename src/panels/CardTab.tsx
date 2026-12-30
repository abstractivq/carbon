import { tr } from '../i18n';
import { TextColor } from './TextColor';
import { minimumSize } from '../canvas/canvas-geometry';
import { fileAction } from '../lib/attachments';
import { Download, Replace, Maximize2 } from 'lucide-react';
import { useState } from 'react';
import {
  Bold, Italic, Underline,
  AlignLeft,
  AlignRight,
  AlignCenter,
  Lock,
  Pin,
  ChevronsDownUp,
  CopyPlus,
  Trash2,
} from 'lucide-react';
import type { Editor } from '../hooks/useEditor';
import { Icon } from '../components/UI';
import type { TextCardData } from '../types/board';
import { colors } from '../db/seed';
import { Slider } from '../components/Slider';
const names = [
  tr("Синий"),
  tr("Оранжевый"),
  tr("Зелёный"),
  tr("Фиолетовый"),
  tr("Жёлтый"),
  tr("Голубой"),
  tr("Красный"),
  tr("Салатовый"),
  tr("Розовый"),
  tr("Серый"),
];
function NumberBox({
  label,
  n,
  min,
  max,
  change,
}: {
  label: string;
  n: number;
  min: number;
  max: number;
  change: (v: number) => void;
}) {
  const [draft, set] = useState<string>();
  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      value={draft ?? Math.round(n)}
      onChange={(e) => set(e.target.value)}
      onBlur={() => {
        if (draft) {
          const v = Math.round(Math.min(max, Math.max(min, +draft)));
          if (v !== n) change(v);
        }
        set(undefined);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
function TypeControls({ ed, c }: { ed: Editor; c: TextCardData }) {
  const patch = ed.patch;
  return (
    <div className="hc-options">
      <div className="hc-seg">
        <Icon title={tr("Жирный")} aria-pressed={c.fontWeight >= 600} onClick={() => patch({ fontWeight: c.fontWeight >= 600 ? 400 : 700 })}><Bold /></Icon>
        <Icon title={tr("Курсив")} aria-pressed={!!c.italic} onClick={() => patch({ italic: !c.italic })}><Italic /></Icon>
        <Icon title={tr("Подчёркнутый")} aria-pressed={!!c.underline} onClick={() => patch({ underline: !c.underline })}><Underline /></Icon>
      </div>
      <div className="hc-row">
        <select
          aria-label={tr("Шрифт")}
          value={c.fontFamily}
          onChange={(e) => patch({ fontFamily: e.target.value as TextCardData['fontFamily'] })}
        >
          <option value="inter">Inter</option>
          <option value="manrope">Manrope</option>
          <option value="mono">JetBrains Mono</option>
          <option value="serif">Georgia / Serif</option>
          <option value="display">Space Grotesk</option>
          <option value="roboto">Roboto</option>
          <option value="lora">Lora</option>
          <option value="oswald">Oswald</option>
          <option value="nunito">Nunito</option>
          <option value="rubik">Rubik</option>
          <option value="caveat">Caveat</option>
        </select>
        <NumberBox
          label={tr("Размер шрифта")}
          n={c.fontSize}
          min={11}
          max={72}
          change={(fontSize) => patch({ fontSize })}
        />
      </div>
        <div className="hc-seg">
          {(
            [
              ['left', AlignLeft, tr("Слева")],
              ['center', AlignCenter, tr("По центру")],
              ['right', AlignRight, tr("Справа")],
            ] as const
          ).map(([v, I, title]) => (
            <Icon
              key={v}
              title={title}
              aria-pressed={c.textAlign === v}
              onClick={() => patch({ textAlign: v })}
            >
              <I />
            </Icon>
          ))}
        </div>
      <TextColor ed={ed} card={c} />
    </div>
  );
}
export function Properties({ ed }: { ed: Editor }) {
  const { selected, patch } = ed;
  if (!selected.length) return <p>{tr("Выбери карточку на холсте")}</p>;
  const c = selected[0],
    single = selected.length === 1,
    locked = selected.every((a) => a.locked);
  const free = selected.every((c) => c.type === 'text' && c.free);
  const end = ed.history.endGroup;
  const { minW, minH } = minimumSize(c);
  const longest = Math.max(c.w, c.h);
  const minSize = Math.min(4000, longest * Math.max(minW / c.w, minH / c.h));

  return (
    <>
      {!single && <div>{tr("Выбрано карточек:")} {selected.length}</div>}
      {single && (c.type === 'media' || c.type === 'file') && (
        <div className="hc-options">
          <div className="hc-row">
            <button className="hc-asset-name" disabled={locked} title={c.name} onClick={() => ed.editCard(c)}>
              <span>{c.name}</span>
            </button>
            {c.type === 'media' && (
              <Icon title={tr("Открыть")} onClick={() => ed.attachments.view(c)}>
                <Maximize2 />
              </Icon>
            )}
            <Icon title={tr("Скачать")} onClick={() => fileAction(c, 'download', ed.toast)}>
              <Download />
            </Icon>
            <Icon
              title={tr("Заменить файл")}
              disabled={locked}
              onClick={() => ed.attachments.pick(c.type, undefined, c)}
            >
              <Replace />
            </Icon>
          </div>
          {c.type === 'media' && (
            <>
              <input
                className="hc-caption-input"
                disabled={locked}
                aria-label={tr("Подпись к медиа")}
                placeholder={tr("Добавить подпись")}
                maxLength={255}
                value={c.caption}
                onChange={(e) => ed.change({ ...c, caption: e.target.value }, tr("Подпись"), 'caption' + c.id)}
                onBlur={end}
              />
              <div className="hc-seg">
                {(['contain', 'cover'] as const).map((f) => (
                  <button
                    key={f}
                    disabled={locked}
                    aria-pressed={c.fit === f}
                    onClick={() => ed.change({ ...c, fit: f }, tr("Масштаб медиа"))}
                  >
                    {f === 'contain' ? tr("Вписать") : tr("Заполнить")}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      <fieldset disabled={locked}>
        {(single || free) && c.type === 'text' && <TypeControls ed={ed} c={c} />}
        {!free && (
          <div className="hc-options">
            <div className="hc-swatches">
              {colors.map((color, i) => (
                <button
                  key={color}
                  title={names[i]}
                  aria-label={names[i]}
                  aria-pressed={selected.every((a) =>
                    color === 'gray' ? !a.tinted : a.tinted && a.color === color,
                  )}
                  style={{ background: 'var(--card-' + color + ')' }}
                  onClick={() => patch({ color, tinted: color !== 'gray' }, tr("Цвет"))}
                />
              ))}
            </div>
            <div className="hc-seg">
                {(['soft', 'solid'] as const).map((fill) => (
                  <button
                    key={fill}
                    aria-pressed={selected.every((a) => a.fill === fill)}
                    onClick={() => patch({ fill }, tr("Заливка"))}
                  >
                    {fill === 'soft' ? tr("Мягкая") : tr("Плотная")}
                  </button>
                ))}
            </div>
            {c.type !== 'text' && <Slider
              label={tr("Непрозрачность")}
              min={20}
              max={100}
              step={5}
              value={c.opacity * 100}
              change={(v) => patch({ opacity: v / 100 }, tr("Прозрачность"), 'gesture-opacity')}
              unit="%"
              end={end}
            />}
              <Slider
                label={tr("Скругление")}
                min={0}
                max={32}
                value={c.radius}
                change={(radius) => patch({ radius }, tr("Скругление"), 'gesture-radius')}
                end={end}
              />
            {single && !c.collapsed && (
              <label className="hc-slider hc-scale">
                {tr("Размер")}
                <input
                  type="range"
                  aria-label={tr("Размер")}
                  min={Math.log(minSize)}
                  max={Math.log(4000)}
                  step="any"
                  value={Math.log(longest)}
                  aria-valuetext={Math.round(c.w) + ' × ' + Math.round(c.h)}
                  onChange={(e) => {
                    const scale = Math.exp(+e.target.value) / longest;
                    patch(
                      { w: Math.min(4000, c.w * scale), h: Math.min(4000, c.h * scale) },
                      tr("Размер"),
                      'gesture-size',
                    );
                  }}
                  onPointerUp={end}
                  onKeyUp={end}
                  onBlur={end}
                />
                <output>
                  {Math.round(c.w)} × {Math.round(c.h)}
                </output>
              </label>
            )}
          </div>
        )}
      </fieldset>
      <div className="hc-row hc-ops">
        <Icon
          title={locked ? tr("Разблокировать") : tr("Заблокировать")}
          aria-pressed={locked}
          onClick={() => ed.toggle('locked')}
        >
          <Lock />
        </Icon>
        <Icon
          title={c.pinned ? tr("Открепить") : tr("Закрепить")}
          disabled={locked}
          aria-pressed={c.pinned}
          onClick={() => ed.toggle('pinned')}
        >
          <Pin />
        </Icon>
        {!free && (
          <Icon
            title={c.collapsed ? tr("Развернуть") : tr("Свернуть")}
            disabled={locked}
            aria-pressed={c.collapsed}
            onClick={() => ed.toggle('collapsed')}
          >
            <ChevronsDownUp />
          </Icon>
        )}
        <Icon title={tr("Дублировать")} onClick={() => ed.insert(selected, undefined, true)}>
          <CopyPlus />
        </Icon>
        <Icon title={tr("Удалить")} disabled={locked} className="hc-red" onClick={() => ed.remove()}>
          <Trash2 />
        </Icon>
      </div>
    </>
  );
}
