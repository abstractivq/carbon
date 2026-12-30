import { tr } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import {
  File,
  FileText,
  FileSpreadsheet,
  FileArchive,
  FileCode,
  FileAudio,
  FileVideo,
  FileImage,
  Play,
  Volume2,
  VolumeX,
  X,
  FileQuestion,
} from 'lucide-react';
import type { Editor } from '../hooks/useEditor';
import type { MediaCardData } from '../types/board';
import { db } from '../db/db';
import { Icon } from '../components/UI';
import { bytes, loadThumb, type Attachment } from '../lib/attachments';

function fileIcon(name: string, mime: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (/^(pdf|docx?|txt|odt|md|rtf)$/.test(ext)) return FileText;
  if (/^(xlsx?|csv|ods)$/.test(ext)) return FileSpreadsheet;
  if (/^(zip|rar|7z|gz|tar)$/.test(ext)) return FileArchive;
  if (/^(json|js|py|ts|css|html|xml|tsx)$/.test(ext)) return FileCode;
  if (mime.startsWith('audio/') || /^(mp3|wav|flac)$/.test(ext)) return FileAudio;
  if (mime.startsWith('video/')) return FileVideo;
  if (mime.startsWith('image/')) return FileImage;
  return File;
}
function useSource(blobId: string) {
  const [src, set] = useState<{ url: string; poster?: string }>();
  useEffect(() => {
    let alive = true,
      url = '';
    db.blobs
      .get(blobId)
      .then((record) => {
        if (!alive) return;
        if (record) {
          url = URL.createObjectURL(record.blob);
          if (record.poster) void loadThumb(blobId, record.poster).catch(() => {});
        }
        set({ url, poster: record?.poster });
      })
      .catch(() => {
        if (alive) set({ url: '' });
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [blobId]);
  return src;
}
function solo(active: HTMLVideoElement) {
  document.querySelectorAll('video').forEach((el) => {
    if (el !== active) el.pause();
  });
}
function Media({ c }: { c: MediaCardData }) {
  const src = useSource(c.blobId);
  const video = useRef<HTMLVideoElement>(null);
  const [started, start] = useState(false),
    [error, fail] = useState(false);
  if (!src) return null;
  if (!src.url || (error && c.kind === 'image'))
    return (
      <div className="hc-missing">
        <FileQuestion />
        {tr("Файл недоступен")}
      </div>
    );
  const style = { objectFit: c.fit };
  if (c.kind === 'image')
    return <img src={src.url} alt={c.name} draggable={false} style={style} onError={() => fail(true)} />;
  function toggle() {
    const el = video.current!;
    if (el.paused) void el.play().catch(() => fail(true));
    else el.pause();
  }
  return (
    <>
      <video
        ref={video}
        aria-label={c.name}
        src={src.url}
        poster={src.poster}
        preload="metadata"
        playsInline
        controls={started || error}
        style={style}
        onPlay={(e) => {
          solo(e.currentTarget);
          start(true);
        }}
        onEnded={() => start(false)}
        onError={() => fail(true)}
      />
      {!error && (
        <div
          className={'hc-play-area' + (started ? ' playing' : '')}
          onClick={(e) => {
            if (started && e.detail === 1) toggle();
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (!started) toggle();
          }}
        />
      )}
      {error ? (
        <span className="hc-unplayable">{tr("Видео не поддерживается")}</span>
      ) : (
        !started && (
          <Icon title={tr("Воспроизвести")} className="hc-play" onClick={() => toggle()}>
            <Play fill="currentColor" />
          </Icon>
        )
      )}
    </>
  );
}
export function AttachmentBody({ c, ed, field }: { c: Attachment; ed: Editor; field: string }) {
  const editing = field === 'caption' || field === 'name';
  const FileIcon = fileIcon(c.name, c.mime);
  const input = editing && (
    <input
      autoFocus
      aria-label={c.type === 'file' ? tr("Имя файла") : tr("Подпись")}
      placeholder={tr("Подпись")}
      maxLength={255}
      defaultValue={c.type === 'file' ? c.name : c.caption}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.value = e.currentTarget.defaultValue;
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (c.type === 'file' && v && c.name !== v) ed.change({ ...c, name: v }, tr("Имя файла"));
        if (c.type === 'media' && c.caption !== v) ed.change({ ...c, caption: v }, tr("Подпись"));
        ed.edit();
      }}
    />
  );
  if (c.collapsed)
    return (
      <div className="hc-title">
        <FileIcon size={17} />
        <b>{c.name}</b>
      </div>
    );
  if (c.type === 'file')
    return (
      <div className="hc-document">
        <span>
          <FileIcon />
        </span>
        <div>
          {input || <b title={c.name}>{c.name}</b>}
          <div>{bytes(c.size)}</div>
        </div>
      </div>
    );
  return (
    <>
      <div className="hc-frame">
        <Media key={c.blobId} c={c} />
      </div>
      {(editing || c.caption) && (
        <div className="hc-caption" title={c.caption}>
          {input || <span>{c.caption}</span>}
        </div>
      )}
    </>
  );
}
export function Lightbox({ card, close }: { card: MediaCardData; close: () => void }) {
  const src = useSource(card.blobId);
  const dialog = useRef<HTMLDialogElement>(null);
  const movie = useRef<HTMLVideoElement>(null);
  const [muted, mute] = useState(false);
  const [p, set] = useState({ x: 0, y: 0, z: 1 });
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    document.querySelectorAll('video').forEach((v) => v.pause());
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="hc-lightbox"
      aria-label={card.name}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onWheel={(e) => {
        if (card.kind === 'video') return;
        const x = e.clientX - innerWidth / 2,
          y = e.clientY - innerHeight / 2;
        set((old) => {
          const z = Math.max(0.2, Math.min(8, old.z * Math.exp(-e.deltaY * 0.002)));
          return { x: x + ((old.x - x) * z) / old.z, y: y + ((old.y - y) * z) / old.z, z };
        });
      }}
    >
      {!src ? null : !src.url ? (
        <p>{tr("Файл недоступен")}</p>
      ) : card.kind === 'image' ? (
        <img
          draggable={false}
          src={src.url}
          alt={card.name}
          style={{ transform: 'translate(' + p.x + 'px,' + p.y + 'px) scale(' + p.z + ')' }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              const { movementX: x, movementY: y } = e;
              set((old) => ({ ...old, x: old.x + x, y: old.y + y }));
            }
          }}
        />
      ) : (
        <video
          src={src.url}
          controls
          ref={movie}
          playsInline
          onPlay={(e) => solo(e.currentTarget)}
          onVolumeChange={(e) => mute(e.currentTarget.muted)}
        />
      )}
      <div className="hc-view-buttons">
        {card.kind === 'video' && (
          <Icon
            title={muted ? tr("Включить звук") : tr("Выключить звук")}
            onClick={() => {
              if (movie.current) movie.current.muted = !muted;
            }}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </Icon>
        )}
        <Icon title={tr("Закрыть")} onClick={close}>
          <X />
        </Icon>
      </div>
      <div className="hc-view-name">
        {card.name} · {card.naturalW} × {card.naturalH}
      </div>
    </dialog>
  );
}
