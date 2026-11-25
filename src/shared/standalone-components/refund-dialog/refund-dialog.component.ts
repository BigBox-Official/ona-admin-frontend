import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminKeepsakePurchaseEntity, AdminKeepsakeRefundEntity, AdminService } from '../../../sdk/ona-api';
import { unwrap } from '../../../utils/api';
import { DESIGN_LABELS, formatMoney, PROVIDER_PAYMENT_LABELS, toMinorUnits } from '../../../utils/format';
import { ApiError } from '../../../utils/types/models/api.model';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';

type Mode = 'full' | 'part';

/**
 * Refund a real payment: asks Paystack or Flutterwave to give the buyer their money back, in full or in part. It only
 * asks: the purchase stays Paid and the design stays unlocked until the provider confirms, so the page shows "Refund
 * requested", never "Refunded". Money moves from here, so the admin types REFUND and gives a reason of 10 to 200
 * characters; the API's own refusals (already refunded, provider unreachable, a refund just sent) show as it words them.
 */
@Component({
  selector: 'ona-refund-dialog',
  imports: [ReactiveFormsModule, ConfirmDialogComponent],
  templateUrl: './refund-dialog.component.html',
  styleUrl: './refund-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefundDialogComponent {
  private readonly adminApi = inject(AdminService);

  readonly visible = model(false);
  readonly weddingId = input.required<string>();
  readonly weddingName = input.required<string>();
  readonly purchase = input.required<AdminKeepsakePurchaseEntity>();
  /** What the API accepted: the page shows "Refund requested" and reads the purchases again. */
  readonly requested = output<AdminKeepsakeRefundEntity>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    mode: new FormControl<Mode>('full', { nonNullable: true }),
    amount: new FormControl('', { nonNullable: true }),
    reason: new FormControl('', { nonNullable: true }),
    confirm: new FormControl('', { nonNullable: true }),
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly provider = computed(() => PROVIDER_PAYMENT_LABELS[this.purchase().provider] ?? this.purchase().provider);
  protected readonly design = computed(() => DESIGN_LABELS[this.purchase().design] ?? this.purchase().design);
  protected readonly currency = computed(() => this.purchase().currency);
  /** Still to give back: the price less part-refunds the provider confirmed and refunds it hasn't answered yet. */
  protected readonly remaining = computed(() => this.purchase().amount - this.purchase().refundedAmount - this.purchase().refundPendingAmount);
  protected readonly unit = computed(() => (this.currency() === 'NGN' ? 'naira' : 'whole units'));
  protected readonly money = (minor: number) => formatMoney(minor, this.currency());

  /** The amount typed, in minor units; NaN when it isn't a number. */
  private readonly typed = computed(() => toMinorUnits(this.value().amount ?? '', this.currency()));
  protected readonly amount = computed(() => (this.value().mode === 'part' ? this.typed() : this.remaining()));
  protected readonly amountOk = computed(() => this.amount() >= 1 && this.amount() <= this.remaining());
  protected readonly partial = computed(() => this.amount() < this.remaining());

  protected readonly canConfirm = computed(() => {
    const { reason, confirm } = this.value();
    const length = (reason ?? '').trim().length;
    return this.amountOk() && length >= 10 && length <= 200 && confirm === 'REFUND';
  });

  protected readonly effects = computed(() => {
    const amount = this.amountOk() ? this.money(this.amount()) : 'The amount';
    const lines = [
      `**${amount}** goes back to the buyer through **${this.provider()}**.`,
      this.partial()
        ? `${this.design()} stays unlocked: only a refund of everything locks it.`
        : `Once ${this.provider()} confirms, ${this.design()} locks again. Until then it stays unlocked and shows Paid.`,
      'Ona only asks the provider. This can’t be cancelled from here, and a fee the buyer paid on top isn’t refunded.',
    ];
    return lines;
  });

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        this.error.set('');
        this.form.reset({ mode: 'full', amount: '', reason: '', confirm: '' });
      });
    });
  }

  /** Typing an amount means "part of it". */
  protected amountFocus() {
    this.form.controls.mode.setValue('part');
  }

  protected submit() {
    if (this.busy() || !this.canConfirm()) return;
    const { mode, reason } = this.form.getRawValue();
    this.error.set('');
    this.busy.set(true);
    this.adminApi.adminWeddingsControllerRefundKeepsakePaymentV1({
      id: this.weddingId(),
      purchaseId: this.purchase().id,
      body: { confirm: 'REFUND', reason: reason.trim(), ...(mode === 'part' ? { amount: this.amount() } : {}) },
    }).pipe(unwrap<AdminKeepsakeRefundEntity>(), finalize(() => this.busy.set(false))).subscribe({
      next: (result) => {
        this.visible.set(false);
        this.requested.emit(result);
      },
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }
}
