import { Injectable, signal } from '@angular/core';

export interface Toastr {
  type?: 'SUCCESS' | 'DANGER' | 'WARNING' | 'INFO';
  title?: string;
  message?: string;
  timeoutMs?: number;
  disableTimeout?: boolean;
  /** A button on the toast, e.g. Undo on the music switch. Pressing it closes the toast. */
  action?: { label: string; run: () => void };
}

@Injectable({
  providedIn: 'root'
})
export class ToastrService {
  readonly toasts = signal<Toastr[]>([]);

  private hasExistingToastr(toast: Toastr) {
    return this.toasts().some(i => i.title === toast.title && i.message === toast.message && i.type === toast.type);
  }

  private addToastr(toast: Toastr) {
    if (this.hasExistingToastr(toast)) return;

    this.toasts.update(prev => [...prev, toast]);
  }

  show(toast: Toastr | string) {
    this.addToastr(typeof toast === 'string' ? { message: toast } : toast);
  }

  showDanger(message: string, title?: string) {
    this.addToastr({ type: 'DANGER', message, title });
  }

  showSuccess(message: string, title?: string) {
    this.addToastr({ type: 'SUCCESS', message, title });
  }

  showInfo(message: string, title?: string) {
    this.addToastr({ type: 'INFO', message, title });
  }

  showWarning(message: string, title?: string) {
    this.addToastr({ type: 'WARNING', message, title });
  }

  /** A confirmation with an Undo ("Turned off. 12 invitations keep it."). */
  showUndo(message: string, undo: () => void) {
    this.addToastr({ message, action: { label: 'Undo', run: undo } });
  }

  remove(toast: Toastr) {
    this.toasts.update(prev => prev.filter((t) => t !== toast));
  }

  clear() {
    this.toasts.set([]);
  }
}
