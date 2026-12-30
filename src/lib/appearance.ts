import type { CSSProperties } from 'react';
import type { BoardBackground, Card, TextCardData } from '../types/board';
import '@fontsource-variable/manrope';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/roboto';
import '@fontsource-variable/lora';
import '@fontsource-variable/oswald';
import '@fontsource-variable/nunito';
import '@fontsource-variable/rubik';
import '@fontsource-variable/caveat';
import { fonts } from './boardFormat';
export { fonts };
export function cardStyle(c: Card): CSSProperties {
  const tone = 'var(--card-' + c.color + ')';
  const tint = c.tinted ? (c.fill === 'solid' ? 32 : 15) : 0;
  return {
    opacity: c.opacity,
    borderRadius: c.radius,
    background: tint
      ? 'color-mix(in srgb,' + tone + ' ' + tint + '%, #212121)'
      : c.fill === 'solid'
        ? '#484848'
        : undefined,
    borderColor: tint ? 'color-mix(in srgb,' + tone + ' 40%,#303030)' : undefined,
    '--mark': c.tinted ? tone : '#ccc',
  } as CSSProperties;
}
export function textStyle(c: TextCardData): CSSProperties {
  return {
    color: c.textColor,
    fontFamily: fonts[c.fontFamily],
    fontStyle: c.italic ? 'italic' : 'normal',
    textDecoration: c.underline ? 'underline' : 'none',
    fontSize: c.fontSize,
    fontWeight: c.fontWeight,
    textAlign: c.textAlign,
  };
}
export const order = (a: Card, b: Card) => Number(a.pinned) - Number(b.pinned) || a.z - b.z;
export function background(bg: BoardBackground, zoom = 1, x = 0, y = 0): CSSProperties {
  let step = bg.step * zoom;
  while (step < 14) step *= 2;
  const ink =
    'color-mix(in srgb,' +
    bg.accent +
    ' ' +
    Math.min(100, bg.opacity * 500 + Math.sqrt(bg.opacity) * 150) +
    '%,transparent)';
  const grid = (angle: number) => 'linear-gradient(' + angle + 'deg,' + ink + ' 1px,transparent 1px)';
  const image =
    bg.kind === 'dots'
      ? 'radial-gradient(circle,' + ink + ' .9px, transparent 1.55px)'
      : bg.kind === 'grid'
        ? grid(0) + ',' + grid(90)
        : bg.kind === 'noise'
          ? "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='3'/%3E%3C/filter%3E%3Cpath fill='white' opacity='.1' filter='url(%23n)' d='M0 0h160v160H0z'/%3E%3C/svg%3E\")"
          : 'none';
  const offset = bg.kind === 'dots' ? step / 2 : 0;
  return {
    backgroundColor: bg.bg,
    backgroundImage: image,
    backgroundSize: bg.kind === 'noise' ? '160px 160px' : step + 'px ' + step + 'px',
    backgroundPosition: x - offset + 'px ' + (y - offset) + 'px',
  };
}
