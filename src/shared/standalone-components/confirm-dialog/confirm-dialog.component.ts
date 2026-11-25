import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { DialogComponent } from '../dialog/dialog.component';

interface Part { text: string; bold: boolean; }

/**
 * A confirmation that says what will happen (DESIGN §19.19): "What happens" lines, any fields the action needs
 * (projected: a reason, "type DELETE"), and "Logged as `operation` with your name." underneath. `**bold**` in an
 * effect line is bold; nothing else is read as markup, so names from the API can't inject anything.
 */
@Component({
  selector: 'ona-confirm-dialog',
  imports: [DialogComponent],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  readonly visible = model(false);
  readonly title = input.required<string>();
  readonly sub = input('');
  readonly effects = input<string[]>([]);
  /** The audit operation this logs as, e.g. `user.suspended`. */
  readonly operation = input<string | null>(null);
  readonly confirmLabel = input.required<string>();
  readonly danger = input(false);
  readonly busy = input(false);
  /** The API's words when the action failed. */
  readonly error = input('');
  /** False until the reason is long enough, "DELETE" is typed, and so on. */
  readonly canConfirm = input(true);
  /** For a dialog whose action already happened (nothing to cancel). */
  readonly noCancel = input(false);

  readonly confirmed = output<void>();

  protected readonly lines = computed<Part[][]>(() => this.effects().map((line) =>
    line.split('**').map((text, i) => ({ text, bold: i % 2 === 1 })).filter((part) => part.text)));
}
