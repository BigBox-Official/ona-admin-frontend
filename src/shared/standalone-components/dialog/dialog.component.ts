import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, model, untracked } from '@angular/core';
import { Dialog } from 'primeng/dialog';

/** The dialogs that are open, oldest first: Escape closes only the one on top. */
const openDialogs: object[] = [];

/**
 * Every dialog in the portal: a title, a line under it, the body, and a footer of buttons (project them with
 * `dialog-footer`). PrimeNG's dialog does the focus trap and the look is Ona's (styles in src/styles/_components.scss).
 * Escape is handled here, not by PrimeNG: it only listens when the dialog has its own close button (`closable`), which
 * Ona's dialogs don't show. Dialogs that must be answered pass `[dismissable]="false"`.
 */
@Component({
  selector: 'ona-dialog',
  imports: [Dialog],
  templateUrl: './dialog.component.html',
  styleUrl: './dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogComponent {
  readonly visible = model(false);
  readonly title = input.required<string>();
  readonly sub = input('');
  /** False for a dialog that must be answered (Escape does nothing). */
  readonly dismissable = input(true);
  /** The dialog's width: 560px, or wider for the notice editor (it is capped to the window). */
  readonly width = input('560px');

  /** What had focus when the dialog opened, so closing puts it back there. */
  private opener: HTMLElement | null = null;

  constructor() {
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !this.dismissable() || openDialogs.at(-1) !== this) return;
      // Capture phase, and stopped here: a drawer or page under the dialog has its own Escape handler, and the key
      // belongs to the dialog on top alone.
      event.preventDefault();
      event.stopPropagation();
      this.visible.set(false);
    };
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', onKeydown, true);
      const at = openDialogs.indexOf(this);
      if (at > -1) openDialogs.splice(at, 1);
    });

    effect(() => {
      const open = this.visible();
      untracked(() => {
        const at = openDialogs.indexOf(this);
        if (open && at === -1) { openDialogs.push(this); document.addEventListener('keydown', onKeydown, true); }
        if (!open && at > -1) { openDialogs.splice(at, 1); document.removeEventListener('keydown', onKeydown, true); }
        if (open) {
          this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        } else if (this.opener) {
          const opener = this.opener;
          this.opener = null;
          // After the dialog has left the page; the opener may have gone too (e.g. the menu it was in).
          setTimeout(() => { if (opener.isConnected) opener.focus(); });
        }
      });
    });
  }
}
