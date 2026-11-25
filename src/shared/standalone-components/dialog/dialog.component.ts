import { ChangeDetectionStrategy, Component, effect, input, model, untracked } from '@angular/core';
import { Dialog } from 'primeng/dialog';

/**
 * Every dialog in the portal: a title, a line under it, the body, and a footer of buttons (project them with
 * `dialog-footer`). PrimeNG's dialog does the focus trap, Escape and returning focus; the look is Ona's (styles in
 * src/styles/_components.scss). Dialogs that must be answered pass `[dismissable]="false"`.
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

  /** What had focus when the dialog opened, so closing puts it back there. */
  private opener: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const open = this.visible();
      untracked(() => {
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
