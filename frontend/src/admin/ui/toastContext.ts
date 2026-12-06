import { createContext, useContext } from 'react';

export type ToastTone = 'ok' | 'error';
export type ShowToast = (message: string, tone?: ToastTone) => void;

export const ToastContext = createContext<ShowToast>(() => undefined);

/** Shows a short message at the bottom of the screen. */
export const useToast = () => useContext(ToastContext);
