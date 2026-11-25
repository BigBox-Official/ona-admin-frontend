import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminKeepsakePurchaseEntity, AdminKeepsakeRefundEntity, AdminService, AdminTransactionDetailEntity } from '../../../../../sdk/ona-api';
import { unwrap } from '../../../../../utils/api';
import { DESIGN_LABELS, formatMoney, PROVIDER_PAYMENT_LABELS } from '../../../../../utils/format';
import { shortDateTime } from '../../../../../utils/relative-time';
import { ApiError } from '../../../../../utils/types/models/api.model';

/**
 * One payment: what it was, who paid, the provider's own reference, and each refund the provider confirmed. Read when it
 * opens. **Refund payment** is here (the same dialog as on the wedding's Keepsakes tab) for a paid Paystack or Flutterwave
 * payment with something left; it only asks the provider, so "Refund requested" shows (from the API's pending amount) until
 * the provider confirms. Never contact details: the buyer is a name.
 */
@Component({
  selector: 'ona-transaction-drawer',
  standalone: false,
  templateUrl: './transaction-drawer.component.html',
  styleUrl: './transaction-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransactionDrawerComponent {
  private readonly adminApi = inject(AdminService);

  /** The transaction to show, or null when closed. */
  readonly id = input<string | null>(null);
  readonly closed = output<void>();
  /** A refund was accepted for this payment: the list behind the panel should be read again. */
  readonly requested = output<void>();

  protected readonly detail = signal<AdminTransactionDetailEntity | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly provider = computed(() => { const d = this.detail(); return d ? (PROVIDER_PAYMENT_LABELS[d.provider] ?? d.provider) : ''; });
  protected readonly money = formatMoney;
  protected readonly dateTime = (iso: string) => `${shortDateTime(iso)} UTC`;
  protected readonly designLabel = (design: string) => DESIGN_LABELS[design] ?? design;
  protected readonly state = computed(() => {
    const d = this.detail();
    if (!d) return { tone: 'grey', label: '' };
    if (d.status === 'paid' && d.refundPendingAmount > 0) return { tone: 'warn', label: `Refund requested: waiting for ${this.provider()} to confirm` };
    if (d.status === 'pending') return { tone: 'warn', label: 'Pending: checkout started, not paid' };
    if (d.status === 'refunded') return { tone: 'grey', label: 'Refunded in full' };
    return d.refundedAmount > 0 && d.refundedAmount < d.amount ? { tone: 'warn', label: 'Part-refunded' } : { tone: 'ok', label: 'Paid' };
  });
  /** Still to give back; only a paid, real payment can be refunded. */
  protected readonly left = computed(() => { const d = this.detail(); return d ? d.amount - d.refundedAmount - d.refundPendingAmount : 0; });

  // Refund payment
  protected readonly refundOpen = signal(false);
  /** Why the button is off, for a paid payment with something left that can't be refunded from here (the panel shows the button only for those). */
  protected readonly whyNot = computed(() => {
    const d = this.detail();
    if (!d) return '';
    if (!d.product) return 'The wedding was deleted. Refund it in the provider’s dashboard.';
    if (d.provider !== 'paystack' && d.provider !== 'flutterwave') return `${this.provider()} refunds its own payments. Do it in its dashboard.`;
    return '';
  });
  /** What the shared refund dialog needs, from this payment. */
  protected readonly purchase = computed<AdminKeepsakePurchaseEntity | null>(() => {
    const d = this.detail();
    if (!d?.product) return null;
    return {
      id: d.product.purchaseId, design: d.product.design, provider: d.provider, amount: d.amount, currency: d.currency, status: d.status,
      buyerUserId: d.buyerUserId, createdAt: d.createdAt, paidAt: d.paidAt, refundedAmount: d.refundedAmount, refundedAt: d.refundedAt,
      refundPendingAmount: d.refundPendingAmount, refundRequestedAt: d.refundRequestedAt,
    };
  });
  protected readonly weddingName = computed(() => { const p = this.detail()?.product; return p ? `${p.nameA} & ${p.nameB}` : ''; });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.detail.set(null);
        this.error.set('');
        this.refundOpen.set(false);
        if (id) this.load(id);
      });
    });
  }

  private load(id: string) {
    this.loading.set(true);
    this.adminApi.adminTransactionsControllerDetailV1({ id }).pipe(unwrap<AdminTransactionDetailEntity>(), finalize(() => this.loading.set(false))).subscribe({
      next: (detail) => this.detail.set(detail),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  /** The provider accepted a refund: the payment is read again (it now carries the pending amount) and so is the list. */
  protected refundRequested(_result: AdminKeepsakeRefundEntity) {
    const id = this.detail()?.id;
    if (!id) return;
    this.requested.emit();
    this.load(id);
  }

  protected onVisible(open: boolean) {
    if (!open && !this.refundOpen()) this.closed.emit();
  }
}
