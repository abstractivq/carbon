import { language, tr } from '../i18n';
import { db } from '../db/db';
import { id, note } from '../db/seed';
import type { FileCardData, MediaCardData } from '../types/board';

export type Attachment = MediaCardData | FileCardData;
export const mb = 1024 ** 2;
export function bytes(n: number) {
  const unit = n >= 1024 * mb ? 3 : n >= mb ? 2 : n >= 1024 ? 1 : 0;
  return (
    (n / 1024 ** unit).toLocaleString(language, { maximumFractionDigits: 1 }) +
    ' ' +
    [tr("Б"), tr("КБ"), tr("МБ"), tr("ГБ")][unit]
  );
}
export const thumbs = new Map<string, HTMLImageElement>();
export async function loadThumb(blobId: string, poster?: string) {
  if (thumbs.has(blobId)) return;
  const src = poster ?? (await db.blobs.get(blobId))?.poster;
  if (!src) return;
  const img = new Image();
  img.src = src;
  await img.decode();
  if (thumbs.size >= 180) thumbs.delete(thumbs.keys().next().value!);
  thumbs.set(blobId, img);
}
function inspect(file: File, video: boolean) {
  return new Promise<{ naturalW: number; naturalH: number; duration?: number; poster?: string } | undefined>(
    (resolve) => {
      const el = video ? document.createElement('video') : new Image();
      const url = URL.createObjectURL(file);
      const finish = (ok = false) => {
        clearTimeout(timer);
        el.onerror = el.onload = null;
        let result;
        if (ok || el instanceof HTMLVideoElement) {
          const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
          const h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
          const duration =
            el instanceof HTMLVideoElement && Number.isFinite(el.duration) ? el.duration : undefined;
          let poster;
          if (w && h && ok)
            try {
              const frame = document.createElement('canvas'),
                scale = Math.min(1, 360 / Math.max(w, h));
              frame.width = Math.max(1, w * scale);
              frame.height = Math.max(1, h * scale);
              frame.getContext('2d')!.drawImage(el, 0, 0, frame.width, frame.height);
              poster = frame.toDataURL('image/webp', 0.78);
            } catch {}
          if (video || (w && h)) result = { naturalW: w || 320, naturalH: h || 180, duration, poster };
        }
        if (el instanceof HTMLVideoElement) {
          el.onloadeddata = null;
          el.removeAttribute('src');
          el.load();
        }
        URL.revokeObjectURL(url);
        resolve(result);
      };
      const timer = window.setTimeout(() => finish(), 7000);
      el.onerror = () => finish();
      if (el instanceof HTMLVideoElement) {
        el.preload = 'auto';
        el.onloadeddata = () => finish(true);
      } else el.onload = () => finish(true);
      el.src = url;
    },
  );
}

export async function prepare(
  file: File,
  asFile: boolean,
  toast: (msg: string) => void,
): Promise<Attachment> {
  const video = file.type.startsWith('video/') || (!file.type && /\.(mp4|webm|ogv)$/i.test(file.name));
  const image =
    file.type.startsWith('image/') || (!file.type && /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(file.name));
  const info = !asFile && (image || video) ? await inspect(file, video) : undefined;
  const blobId = id(),
    { name, size, type: mime } = file;
  await db.blobs.add({ id: blobId, name, size, mime, blob: file, poster: info?.poster });
  const data = { blobId, name, mime };
  if (!info) {
    if (!asFile && image) toast(tr("Картинка не открылась, добавил как файл"));
    return { ...note(0, 0, 0, 'gray', '', '', 260, 96), type: 'file', ...data, size };
  }
  const { poster, ...dim } = info;
  if (poster) await loadThumb(blobId, poster).catch(() => {});
  const ratio = dim.naturalW / dim.naturalH;
  const w = Math.min(320, (video ? 480 : 420) * ratio);
  const h = Math.max(80, w / ratio);
  return {
    ...note(0, 0, 0, 'gray', '', '', Math.max(80, w), h),
    type: 'media',
    ...data,
    ...dim,
    kind: video ? 'video' : 'image',
    caption: '',
    fit: video ? 'cover' : 'contain',
  };
}
export function resizeMedia(c: MediaCardData, dx: number, dy: number) {
  const ratio = c.naturalW / c.naturalH;
  const width = Math.abs(dx) >= Math.abs(dy) ? c.w + dx : (c.h + dy) * ratio;
  const w = Math.min(4000, 4000 * ratio, Math.max(80, 60 * ratio, width));
  return { w: Math.max(80, w), h: Math.max(60, w / ratio) };
}
export const canOpen = (mime: string) =>
  /^(application\/pdf|text\/plain|image\/(png|jpeg|gif|webp|avif|bmp)|video\/(mp4|webm|ogg)|audio\/(mpeg|wav|ogg))$/i.test(
    mime,
  );
export async function fileAction(
  c: Attachment,
  action: 'tab' | 'download' | 'copy',
  toast: (s: string) => void,
) {
  const tab = action === 'tab' ? window.open('about:blank', '_blank') : null;
  if (tab) tab.opener = null;
  try {
    const record = await db.blobs.get(c.blobId);
    if (!record) throw Error();
    const url = URL.createObjectURL(record.blob);
    try {
      if (action === 'copy') {
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext('2d')!.drawImage(img, 0, 0);
        const png = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject())),
        );
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        toast(tr("Картинка скопирована"));
      } else if (tab && canOpen(record.blob.type)) tab.location.replace(url);
      else {
        tab?.close();
        const link = document.createElement('a');
        link.href = url;
        link.download = c.name;
        link.click();
      }
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  } catch {
    tab?.close();
    toast(action === 'copy' ? tr("Не удалось скопировать картинку") : tr("Файл недоступен"));
  }
}
