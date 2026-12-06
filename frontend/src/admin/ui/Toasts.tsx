import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { ToastContext, type ToastTone } from './toastContext';
import styles from './ui.module.css';

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

/** Holds the toasts; errors stay until closed, confirmations go after 4 seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const close = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (message: string, tone: ToastTone = 'ok') => {
      const id = ++next.current;
      setToasts((t) => [...t.slice(-2), { id, message, tone }]);
      if (tone === 'ok') setTimeout(() => close(id), 4000);
    },
    [close],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.toasts} role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`${styles.toast} ${t.tone === 'error' ? styles.toastError : ''}`}
          >
            <Icon name={t.tone === 'error' ? 'alert' : 'check'} size={18} />
            <span>{t.message}</span>
            <button type="button" onClick={() => close(t.id)} aria-label="Dismiss">
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
