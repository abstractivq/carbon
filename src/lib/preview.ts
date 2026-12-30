import { tr } from '../i18n';
import { thumbs } from './attachments';
import { drawInk } from '../canvas/paint';
import { labelFont } from './labels';
import type { Board, Card } from '../types/board';
import { order, fonts } from './appearance';

function drawCard(ctx: CanvasRenderingContext2D, c: Card, styles: CSSStyleDeclaration) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.globalAlpha = c.opacity;
  const tone = styles.getPropertyValue('--card-' + c.color).trim();
  if (c.type === 'text' && c.free) {
    ctx.fillStyle = c.textColor ?? (c.tinted ? tone : '#eee');
    ctx.font = labelFont(c);
    ctx.textAlign = c.textAlign;
    const x = c.textAlign === 'center' ? c.w / 2 : c.textAlign === 'right' ? c.w : 0;
    if (c.graphNode) {
      ctx.beginPath();
      ctx.arc(c.w / 2, 10, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#efeff1';
      ctx.fill();
      ctx.translate(0, 30);
    }
    const display = c.text.replace(/\[\[([^\]\n]+)\]\]/g, (_, key) =>
      Object.hasOwn(c.captions ?? {}, key) ? c.captions![key] : key);
    display.split('\n').forEach((line, i) => ctx.fillText(line, x, c.fontSize * (1 + 1.35 * i)));
    ctx.restore();
    return;
  }
  const base = ['yellow', 'orange', 'lime'].includes(c.color)
    ? '#373737'
    : ['green', 'red', 'pink'].includes(c.color)
      ? '#222'
      : '#2b2b2b';
  ctx.fillStyle = c.tinted ? '#212121' : c.fill === 'solid' ? '#484848' : base;
  ctx.beginPath();
  ctx.roundRect(0, 0, c.w, c.h, c.radius);
  ctx.clip();
  ctx.fill();
  if (c.tinted) {
    ctx.globalAlpha = c.opacity * (c.fill === 'solid' ? 0.32 : 0.15);
    ctx.fillStyle = tone;
    ctx.fill();
    ctx.globalAlpha = c.opacity;
  }
  ctx.strokeStyle = '#ffffff33';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = c.tinted ? tone : '#aaa';
  if (!c.collapsed && c.type !== 'media') ctx.fillRect(c.w / 2 - 16, 8, 32, 4);
  if (c.type === 'media' || c.type === 'file') {
    ctx.fillStyle = '#eee';
    ctx.font = '500 14px "Inter Variable"';
    if (c.collapsed) ctx.fillText(c.name, 14, 27, c.w - 28);
    else if (c.type === 'file') {
      const y = c.h / 2;
      ctx.strokeStyle = c.tinted ? tone : '#ccc';
      ctx.strokeRect(20, y - 14, 21, 28);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(25, y - 5, 11, 2);
      ctx.fillRect(25, y + 1, 8, 2);
      ctx.fillText(c.name, 55, y + 5, c.w - 70);
    } else {
      const img = thumbs.get(c.blobId);
      const h = c.caption ? Math.max(1, c.h - 30) : c.h;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, c.w, h);
      ctx.clip();
      if (img) {
        const scale = (c.fit === 'contain' ? Math.min : Math.max)(c.w / img.width, h / img.height);
        const w = img.width * scale,
          height = img.height * scale;
        ctx.drawImage(img, (c.w - w) / 2, (h - height) / 2, w, height);
      }
      if (c.kind === 'video') {
        ctx.translate(c.w / 2, h / 2);
        ctx.fillStyle = '#0009';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.moveTo(-6, -9);
        ctx.lineTo(9, 0);
        ctx.lineTo(-6, 9);
        ctx.fill();
      } else if (!img) ctx.fillText(c.name, 10, h / 2, c.w - 20);
      ctx.restore();
      if (c.caption) ctx.fillText(c.caption, 10, c.h - 10, c.w - 20);
    }
    ctx.restore();
    return;
  }
  const size = c.type === 'text' ? c.fontSize : 14;
  const family =
    c.type === 'text'
      ? fonts[c.fontFamily].replace('var(--font-sans)', '"Inter Variable"')
      : '"Inter Variable"';
  ctx.fillStyle = c.type === 'text' && c.textColor ? c.textColor : '#eee';
  ctx.textAlign = c.type === 'text' ? c.textAlign : 'left';
  const x = ctx.textAlign === 'center' ? c.w / 2 : ctx.textAlign === 'right' ? c.w - 14 : 14;
  const title = Math.max(14, size + 1);
  ctx.font = '600 ' + title + 'px ' + family;
  ctx.fillText(c.title, x, c.collapsed ? 27 : 26 + title, c.w - 28);
  if (!c.collapsed) {
    let y = 39 + title;
    ctx.beginPath();
    ctx.rect(10, y - 4, c.w - 20, Math.max(0, c.h - 21 - y));
    ctx.clip();
    if (c.type === 'text') {
      ctx.font = labelFont(c);
      for (const line of c.text.replace(/\[\[([^\]\n]+)\]\]/g, (_, key) =>
        Object.hasOwn(c.captions ?? {}, key) ? c.captions![key] : key).split('\n')) {
        let row = '';
        for (const word of line.split(' ')) {
          if (row && ctx.measureText(row + word).width > c.w - 28) {
            ctx.fillText(row.trimEnd(), x, y + size);
            y += size * 1.55;
            row = '';
          }
          if (y >= c.h) break;
          row += word + ' ';
        }
        ctx.fillText(row.trimEnd(), x, y + size);
        y += size * 1.55;
        if (y >= c.h) break;
      }
    } else {
      ctx.font = '14px "Inter Variable"';
      for (const i of c.items) {
        ctx.fillStyle = i.done ? '#aaa' : '#eee';
        ctx.strokeStyle = c.tinted ? tone : '#ccc';
        ctx.beginPath();
        ctx.arc(26, y + 12, 8, 0, Math.PI * 2);
        ctx.stroke();
        if (i.done) ctx.fill();
        ctx.fillText(i.text, 43, y + 17, c.w - 55);
        if (i.done) ctx.fillRect(43, y + 12, Math.min(c.w - 55, ctx.measureText(i.text).width), 1.5);
        y += 27;
        if (y >= c.h) break;
      }
    }
  }
  ctx.restore();
}

export function renderBoardPreview(board: Board, width = 640, height = 400) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { background: bg, cards, lines, strokes } = board;
    ctx.fillStyle = bg.bg;
    ctx.fillRect(0, 0, width, height);
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    function include(x: number, y: number) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    for (const c of cards) {
      include(c.x, c.y);
      include(c.x + c.w, c.y + c.h);
    }
    for (const s of strokes)
      for (let i = 0; i < s.points.length; i += 3) include(s.points[i], s.points[i + 1]);
    for (const l of lines) {
      if (!l.fromCardId) include(l.x1, l.y1);
      if (!l.toCardId) include(l.x2, l.y2);
    }
    if (!Number.isFinite(left)) return;
    const scale = Math.min(
      width / 980,
      (0.76 * width) / Math.max(1, right - left),
      (0.76 * height) / Math.max(1, bottom - top),
    );
    if (bg.kind === 'dots' || bg.kind === 'grid') {
      const step = Math.max(14, bg.step * scale);
      ctx.fillStyle = bg.accent;
      ctx.globalAlpha = Math.min(1, bg.opacity * 13);
      for (let x = 0; x < width; x += step) {
        if (bg.kind === 'grid') ctx.fillRect(x, 0, 1, height);
        else for (let y = 0; y < height; y += step) ctx.fillRect(x, y, 2, 2);
      }
      if (bg.kind === 'grid') for (let y = 0; y < height; y += step) ctx.fillRect(0, y, width, 1);
      ctx.globalAlpha = 1;
    } else if (bg.kind === 'noise') {
      ctx.fillStyle = '#ffffff08';
      for (let i = 0; i < 24000; i++) ctx.fillRect(Math.random() * width, Math.random() * height, 1, 1);
    }
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(right + left) / 2, -(bottom + top) / 2);
    drawInk(ctx, board, scale, undefined, 'all', strokes.length >= 100);
    const styles = getComputedStyle(document.documentElement);
    for (const c of cards.slice().sort(order)) drawCard(ctx, c, styles);
    return canvas.toDataURL();
  } catch (error) {
    console.warn(tr("Не удалось построить миниатюру"), error);
  }
}
