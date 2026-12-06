import { type ReactNode, useEffect, useId, useRef } from 'react';
import styles from './Dialog.module.css';

/** Modal dialog on the native <dialog>: focus is trapped, Escape closes, focus returns on close. */
export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className={`panel ${styles.panel}`}>
        <div className={styles.head}>
          <div>
            <h3 id={titleId}>{title}</h3>
            {subtitle && (
              <p className="note" style={{ marginTop: 6 }}>
                {subtitle}
              </p>
            )}
          </div>
          <button className={styles.x} type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}
