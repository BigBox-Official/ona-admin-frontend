import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { finalize, switchMap, tap } from 'rxjs';
import {
  AdminKeepsakeEntity, AdminKeepsakePriceEntity, AdminKeepsakePurchaseEntity, AdminKeepsakeRefundEntity, AdminService, AdminWeddingDetailEntity, KeepsakeDesign
} from '../../../../sdk/ona-api';
import { ToastrService } from '../../../../shared/services/toast/toastr.service';
import { unwrap } from '../../../../utils/api';
import { DESIGN_LABELS, formatMoney, KEEPSAKE_STATUS, PROVIDER_PAYMENT_LABELS } from '../../../../utils/format';
import { relativeTime, shortDateTime, timeUntil } from '../../../../utils/relative-time';
import { ApiError } from '../../../../utils/types/models/api.model';

const DESIGNS: KeepsakeDesign[] = [KeepsakeDesign.CLASSIC, KeepsakeDesign.HEIRLOOM, KeepsakeDesign.SIGNATURE];

interface DesignCard {
  design: KeepsakeDesign;
  label: string;
  state: { tone: string; label: string };
  line: string;
  /** Unlock by hand, lock a gift again, refund a payment, or nothing (free, not for sale, a refund already asked for). */
  action: 'grant' | 'lock' | 'refund-payment' | null;
  purchaseId: string | null;
}

type Pending = { kind: 'grant'; design: KeepsakeDesign } | { kind: 'lock'; purchase: AdminKeepsakePurchaseEntity };

/** Providers whose payments can be refunded from the portal; the stores refund their own. */
const REFUNDABLE = ['paystack', 'flutterwave'];

/**
 * The Keepsakes tab: the Designs card (what each design costs for this wedding, whether it's unlocked, Unlock, Lock again
 * for a gift and Refund payment for a real one), the purchase history, then the PDF jobs. Purchases and prices are read once, one after the other, when the tab
 * opens. Files are never downloadable here: they hold guests' names.
 */
@Component({
  selector: 'ona-wedding-keepsakes',
  standalone: false,
  templateUrl: './wedding-keepsakes.component.html',
  styleUrl: './wedding-keepsakes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeddingKeepsakesComponent implements OnInit {
  private readonly adminApi = inject(AdminService);
  private readonly toastr = inject(ToastrService);

  readonly wedding = input.required<AdminWeddingDetailEntity>();
  /** The wedding's own name, for the dialogs. */
  readonly weddingName = input.required<string>();
  /** Something changed on the wedding (a design unlocked or locked): read it again. */
  readonly changed = output<void>();

  protected readonly purchases = signal<AdminKeepsakePurchaseEntity[]>([]);
  protected readonly prices = signal<AdminKeepsakePriceEntity[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  // The confirmation
  protected readonly pending = signal<Pending | null>(null);
  protected readonly dialogOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionError = signal('');

  // Refunding a payment: its own dialog. The API only asks the provider, and a purchase stays Paid until the provider
  // confirms; what was asked and not yet answered comes back as `refundPendingAmount` ("Refund requested").
  protected readonly refunding = signal<AdminKeepsakePurchaseEntity | null>(null);
  protected readonly refundOpen = signal(false);

  /** Priced in the wedding's currency, or USD when that currency has no prices. */
  protected readonly currency = computed(() => {
    const wanted = this.wedding().currency;
    return this.prices().some((p) => p.currency === wanted) ? wanted : 'USD';
  });

  protected readonly cards = computed<DesignCard[]>(() => {
    const currency = this.currency();
    return DESIGNS.map((design) => {
      const label = DESIGN_LABELS[design];
      const price = this.prices().find((p) => p.design === design && p.currency === currency);
      const paid = this.purchases().find((p) => p.design === design && p.status === 'paid');
      const free = (!price && design === KeepsakeDesign.CLASSIC) || price?.amount === 0;

      if (free) return { design, label, state: { tone: 'ok', label: 'Free' }, line: `Free in ${currency}`, action: null, purchaseId: null };
      if (paid) {
        const how = paid.provider === 'admin' ? PROVIDER_PAYMENT_LABELS['admin'] : `${PROVIDER_PAYMENT_LABELS[paid.provider]} · ${formatMoney(paid.amount, paid.currency)}`;
        const part = paid.refundedAmount ? ` · ${formatMoney(paid.refundedAmount, paid.currency)} refunded` : '';
        const waiting = paid.refundPendingAmount ? ` · ${formatMoney(paid.refundPendingAmount, paid.currency)} waiting for ${PROVIDER_PAYMENT_LABELS[paid.provider]} to confirm` : '';
        const line = `${how}${part}${waiting} · ${relativeTime(paid.createdAt)}`;
        const state = paid.refundPendingAmount ? { tone: 'warn', label: 'Refund requested' } : { tone: 'ok', label: 'Unlocked' };
        // What is left to give back, after the part-refunds confirmed and the ones still waiting.
        const left = paid.amount - paid.refundedAmount - paid.refundPendingAmount;
        const refundable = REFUNDABLE.includes(paid.provider);
        const action = refundable && left > 0 ? 'refund-payment' : refundable && paid.refundPendingAmount ? null : 'lock';
        return { design, label, state, line, action, purchaseId: paid.id };
      }
      if (!price) return { design, label, state: { tone: 'grey', label: 'Not for sale' }, line: `No ${currency} price`, action: null, purchaseId: null };
      return { design, label, state: { tone: 'grey', label: 'Locked' }, line: formatMoney(price.amount, currency), action: 'grant', purchaseId: null };
    });
  });

  protected readonly usdFallback = computed(() => this.currency() !== this.wedding().currency);

  protected readonly designLabel = (design: string) => DESIGN_LABELS[design] ?? design;
  protected readonly how = (p: AdminKeepsakePurchaseEntity) => PROVIDER_PAYMENT_LABELS[p.provider] ?? p.provider;
  protected readonly money = formatMoney;
  protected readonly dateTime = shortDateTime;
  protected readonly status = (status: string) => KEEPSAKE_STATUS[status] ?? { tone: 'grey', label: status };

  /** One purchase's badge in the history: Paid, Part-refunded, Refund requested, Refunded (or Taken back, for a gift), Pending. */
  protected purchaseState(p: AdminKeepsakePurchaseEntity): { tone: string; label: string; note: string } {
    if (p.status === 'pending') return { tone: 'warn', label: 'Pending', note: 'Checkout started, not paid' };
    if (p.status === 'refunded') {
      const gift = p.provider === 'admin';
      return { tone: 'grey', label: gift ? 'Taken back' : 'Refunded', note: p.refundedAt ? shortDateTime(p.refundedAt) : '' };
    }
    if (p.refundPendingAmount > 0) {
      return { tone: 'warn', label: 'Refund requested', note: `${formatMoney(p.refundPendingAmount, p.currency)} waiting for ${PROVIDER_PAYMENT_LABELS[p.provider] ?? p.provider} to confirm` };
    }
    if (p.refundedAmount > 0 && p.refundedAmount < p.amount) {
      return { tone: 'warn', label: 'Part-refunded', note: `${formatMoney(p.refundedAmount, p.currency)} of ${formatMoney(p.amount, p.currency)} given back` };
    }
    return { tone: 'ok', label: 'Paid', note: '' };
  }

  // ---- The words of the two confirmations ----
  protected readonly title = computed(() => {
    const p = this.pending();
    if (!p) return '';
    return p.kind === 'grant'
      ? `Unlock ${DESIGN_LABELS[p.design]} for ${this.weddingName()}?`
      : `Lock ${DESIGN_LABELS[p.purchase.design]} again?`;
  });

  protected readonly effects = computed<string[]>(() => {
    const p = this.pending();
    if (!p) return [];
    if (p.kind === 'grant') {
      const label = DESIGN_LABELS[p.design];
      return [
        'No payment is taken. It’s recorded as given by an admin, with your name.',
        `Every host on this wedding can make ${label} keepsakes until guest details are deleted.`,
        `It unlocks **only ${label}**.`,
      ];
    }
    const label = DESIGN_LABELS[p.purchase.design];
    const dashboards: Record<string, string> = { apple: 'App Store Connect', google: 'the Google Play Console', paystack: 'the Paystack dashboard', flutterwave: 'the Flutterwave dashboard', stripe: 'the Stripe dashboard' };
    return [
      p.purchase.provider === 'admin'
        ? 'It was given by an admin, so there’s nothing to refund.'
        : `**This moves no money.** Refund the payment in ${dashboards[p.purchase.provider] ?? 'the payment provider'} first.`,
      `They can’t make new ${label} keepsakes. Ones already made stay with them.`,
    ];
  });

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.loading.set(true);
    this.error.set('');
    // One endpoint at a time: purchases, then prices.
    this.adminApi.adminWeddingsControllerKeepsakePurchasesV1({ id: this.wedding().id }).pipe(
      unwrap<AdminKeepsakePurchaseEntity[]>(),
      tap((purchases) => this.purchases.set(purchases)),
      switchMap(() => this.adminApi.adminKeepsakesControllerPricesV1().pipe(unwrap<AdminKeepsakePriceEntity[]>())),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (prices) => this.prices.set(prices),
      error: (failure: unknown) => this.error.set(ApiError.from(failure).message),
    });
  }

  protected begin(card: DesignCard) {
    if (card.action === 'grant') this.pending.set({ kind: 'grant', design: card.design });
    else {
      const purchase = this.purchases().find((p) => p.id === card.purchaseId);
      if (!purchase) return;
      if (card.action === 'refund-payment') { this.refunding.set(purchase); this.refundOpen.set(true); return; }
      this.pending.set({ kind: 'lock', purchase });
    }
    this.actionError.set('');
    this.dialogOpen.set(true);
  }

  /** The provider accepted a refund: say so, and read the purchases again (the API now reports it as waiting). */
  protected refundRequested(result: AdminKeepsakeRefundEntity) {
    const provider = PROVIDER_PAYMENT_LABELS[result.purchase.provider] ?? result.purchase.provider;
    this.toastr.showSuccess(`Refund of ${formatMoney(result.amount, result.currency)} requested from ${provider}. The design stays unlocked until ${provider} confirms.`);
    this.load();
  }

  protected confirm() {
    const p = this.pending();
    if (!p) return;
    const id = this.wedding().id;
    this.busy.set(true);
    this.actionError.set('');

    const request = p.kind === 'grant'
      ? this.adminApi.adminWeddingsControllerGrantKeepsakeDesignV1({ id, body: { design: p.design } })
      : this.adminApi.adminWeddingsControllerRefundKeepsakePurchaseV1({ id, purchaseId: p.purchase.id });

    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.dialogOpen.set(false);
        const label = DESIGN_LABELS[p.kind === 'grant' ? p.design : p.purchase.design];
        this.toastr.showSuccess(p.kind === 'grant' ? `${label} unlocked for ${this.weddingName()}` : `${label} locked again`);
        this.load();
        this.changed.emit();
      },
      error: (failure: unknown) => this.actionError.set(ApiError.from(failure).message),
    });
  }

  /** What a job's file column says: files are never offered, only when they go. */
  protected fileNote(job: AdminKeepsakeEntity): string {
    if (job.status === 'ready') return job.expiresAt ? `Expires ${timeUntil(job.expiresAt)}` : '—';
    return job.status === 'failed' ? 'Nothing saved' : job.status === 'expired' ? 'Deleted' : '—';
  }
}
