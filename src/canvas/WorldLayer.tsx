import { memo, useMemo, useEffect, useState } from 'react';
import type { Editor } from '../hooks/useEditor';
import { order } from '../lib/appearance';
import { CardShell } from '../cards/CardShell';

const CardView = memo(
  CardShell,
  (a, b) =>
    a.card === b.card &&
    a.z === b.z &&
    a.ed.readOnly === b.ed.readOnly &&
    a.ed.tool === b.ed.tool &&
    a.ed.tab === b.ed.tab &&
    a.ed.caret === b.ed.caret &&
    a.ed.field === b.ed.field &&
    a.ed.ids === b.ed.ids,
);
export function WorldLayer({ ed }: { ed: Editor }) {
  const cam = ed.b.camera;
  const [size, setSize] = useState(() => ({ w: innerWidth, h: innerHeight }));
  useEffect(() => {
    const resize = () => setSize({ w: innerWidth, h: innerHeight });
    addEventListener('resize', resize);
    return () => removeEventListener('resize', resize);
  }, []);
  // Меняем набор видимых элементов только при переходе границы области.
  const step = 2 ** Math.floor(Math.log2(256 / cam.zoom));
  const left = (Math.floor(-cam.x / cam.zoom / step) - 1) * step;
  const top = (Math.floor(-cam.y / cam.zoom / step) - 1) * step;
  const right = (Math.ceil((size.w - cam.x) / cam.zoom / step) + 1) * step;
  const bottom = (Math.ceil((size.h - cam.y) / cam.zoom / step) + 1) * step;

  const objects = useMemo(
    () => ed.caret ? [...ed.b.cards, ed.caret] : ed.b.cards,
    [ed.b.cards, ed.caret],
  );
  // Перестановка DOM-узла во время перетаскивания сбрасывает pointer capture.
  const layers = useMemo(() => new Map([...objects].sort(order).map((c, i) => [c.id, i + 1])), [objects]);
  const cards = useMemo(
    () => objects.map(card => <CardView key={card.id} card={card} z={layers.get(card.id)!} ed={ed} />),
    [objects, ed.ids, ed.field, ed.tool, ed.tab, ed.readOnly],
  );
  const visible = useMemo(
    () =>
      cards.length < 80
        ? cards
        : cards.filter((_, i) => {
            const c = objects[i];
            return (
              (c.type === 'media' && c.kind === 'video') ||
              c === ed.caret ||
              ed.ids.includes(c.id) ||
              (c.x + c.w >= left && c.y + c.h >= top && c.x <= right && c.y <= bottom)
            );
          }),
    [cards, objects, left, right, top, bottom, ed.caret, ed.ids],
  );
  return (
    <div
      className="hc-world"
      style={{
          transform: 'translate3d(' + cam.x + 'px,' + cam.y + 'px,0) scale(' + cam.zoom + ')',
      }}
    >
      {visible}
      {ed.selected.map(
        (c) =>
          !c.locked &&
          !c.collapsed &&
          !(c.type === 'text' && c.free) &&
          !ed.field &&
          c.w * cam.zoom >= 38 &&
          c.h * cam.zoom >= 38 && (
            <div
              key={'resize-' + c.id}
              data-card={c.id}
              className="hc-corners"
              style={{ left: c.x, top: c.y, width: c.w, height: c.h }}
            >
              {['nw', 'ne', 'se', 'sw'].map((dir) => (
                <div key={dir} className="hc-size" data-dir={dir} style={{ scale: 1 / cam.zoom }} />
              ))}
            </div>
          ),
      )}
    </div>
  );
}
