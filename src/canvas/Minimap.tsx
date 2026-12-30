import { tr } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import type { Editor } from '../hooks/useEditor';
import { contentBounds } from './canvas-geometry';
import { endpoints } from './stroke-geometry';
import { update } from '../stores/boardStore';

const width = 184,
  height = 114,
  pad = 10;
const viewport = () => ({ w: innerWidth, h: innerHeight });
export function Minimap({ ed }: { ed: Editor }) {
  const { cards, lines, strokes, camera } = ed.b;
  const [size, resize] = useState(viewport);
  useEffect(() => {
    const change = () => resize(viewport());
    window.addEventListener('resize', change);
    return () => window.removeEventListener('resize', change);
  }, []);
  const content = useMemo(() => contentBounds({ cards, lines, strokes }), [cards, lines, strokes]);
  const x = -camera.x / camera.zoom,
    y = -camera.y / camera.zoom,
    w = size.w / camera.zoom,
    h = size.h / camera.zoom;
  const left = Math.min(x, content.left),
    right = Math.max(x + w, content.right),
    top = Math.min(y, content.top),
    bottom = Math.max(y + h, content.bottom);
  const k = Math.min((width - 2 * pad) / (right - left), (height - 2 * pad) / (bottom - top));
  const [fixed, lock] = useState<{ k: number; dx: number; dy: number }>();
  const map = fixed ?? { k, dx: (width - (left + right) * k) / 2, dy: (height - (top + bottom) * k) / 2 };
  const jump = (px: number, py: number) => {
    ed.stopZoom();
    const b = ed.history.current();
    update(
      {
        ...b,
        camera: {
          zoom: b.camera.zoom,
          x: size.w / 2 - ((px - map.dx) / map.k) * b.camera.zoom,
          y: size.h / 2 - ((py - map.dy) / map.k) * b.camera.zoom,
        },
      },
      true,
    );
  };
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    jump(((e.clientX - rect.left) * width) / rect.width, ((e.clientY - rect.top) * height) / rect.height);
  }
  const drawing = useMemo(
    () => (
      <>
        {strokes.map((s) => (
          <polyline
            key={s.id}
            fill="none"
            stroke={s.color}
            strokeOpacity={s.opacity}
            vectorEffect="non-scaling-stroke"
            points={s.points.filter((_, i) => i % 3 !== 2).join(' ')}
          />
        ))}
        {lines.map((l) => {
          const [a, b] = endpoints(l, cards);
          return (
            <line
              key={l.id}
              stroke={l.color}
              vectorEffect="non-scaling-stroke"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
            />
          );
        })}
        {cards.map((c) => (
          <rect
            key={c.id}
            x={c.x}
            y={c.y}
            width={c.w}
            height={c.h}
            rx={c.radius}
            fill={c.tinted ? 'var(--card-' + c.color + ')' : 'currentColor'}
            opacity={0.55}
          />
        ))}
      </>
    ),
    [strokes, cards, lines],
  );
  return (
    <svg
      className="hc-minimap"
      viewBox={'0 0 ' + width + ' ' + height}
      tabIndex={0}
      role="group"
      aria-label={tr("Мини-карта")}
      onKeyDown={(e) => {
        const directions: Record<string, number[]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        };
        const d = directions[e.key];
        if (!d) return;
        e.preventDefault();
        jump(map.dx + (x + w * (0.5 + d[0] / 3)) * map.k, map.dy + (y + h * (0.5 + d[1] / 3)) * map.k);
      }}
      onPointerDown={(e) => {
        if (e.button) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        lock(map);
        move(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
      }}
      onLostPointerCapture={() => lock(undefined)}
    >
      <title>{tr("Мини-карта · Нажми или перетащи, чтобы переместиться")}</title>
      <g transform={'translate(' + map.dx + ' ' + map.dy + ') scale(' + map.k + ')'}>{drawing}</g>
      <rect
        x={map.dx + x * map.k}
        y={map.dy + y * map.k}
        width={Math.max(2, w * map.k)}
        height={Math.max(2, h * map.k)}
        rx="2"
        fill="currentColor"
        fillOpacity=".06"
        stroke="currentColor"
      />
    </svg>
  );
}
