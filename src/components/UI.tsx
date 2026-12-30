import { tr } from '../i18n';
import { useLayoutEffect, useRef, type ComponentProps } from 'react';
export function Icon({ title, ...props }: ComponentProps<'button'>) {
  return <button type="button" aria-label={title} title={title} {...props} />;
}
export function Name({ value, commit }: { value: string; commit: (value: string) => void }) {
  return (
    <input
      aria-label={tr("Название доски")}
      autoFocus
      className="hc-name"
      onFocus={(e) => e.target.select()}
      defaultValue={value}
      maxLength={100}
      onBlur={(e) => commit(e.target.value.trim() || value)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.currentTarget.value = value;
          e.currentTarget.blur();
        }
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    if (!el.contains(document.activeElement))
      el.querySelector<HTMLElement>('input:not([type=hidden]), textarea, button:enabled')?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog aria-modal="true" aria-label={title} ref={ref} onCancel={close}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function Menu({
  children,
  className = '',
  label,
}: {
  children: React.ReactNode;
  className?: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    ref.current?.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement && ref.current?.contains(document.activeElement))
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div ref={ref} className={'hc-menu ' + className} role="menu" aria-label={label}>
      {children}
    </div>
  );
}
