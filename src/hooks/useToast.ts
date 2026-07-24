import { create } from 'zustand';
import { uid } from '../lib/id';

export interface Toast {
  id: string;
  message: string;
  tone: 'default' | 'success' | 'danger';
}

interface ToastState {
  toasts: Toast[];
  push: (message: string, tone?: Toast['tone']) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = 'default') => {
    const id = uid('t_');
    set((s) => ({ toasts: [...s.toasts, { id, message, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 2600);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(message: string, tone?: Toast['tone']): void {
  useToastStore.getState().push(message, tone);
}
