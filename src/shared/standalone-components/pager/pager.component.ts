import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Constant } from '../../../utils/constants/contants';

/** A page number, or a gap ("…") between two runs of them. */
type Step = number | 'gap';

/**
 * The footer of every admin table: "Showing 26–50 of 312", Previous, the page numbers, Next, and a "Rows per page"
 * dropdown (25, 50, 100). It holds no state: the screen owns `page` and `size` (in the address for the main lists, in
 * the component for the History tabs and the guest list) and asks the API for the page it's told about.
 */
@Component({
  selector: 'ona-pager',
  imports: [DecimalPipe],
  templateUrl: './pager.component.html',
  styleUrl: './pager.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagerComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The page showing, from 1. */
  readonly page = input.required<number>();
  /** Rows per page. */
  readonly size = input.required<number>();
  /** Rows across all pages, for the current filters. */
  readonly total = input.required<number>();
  /** Rows on this page (the last page has fewer), for "Showing 26–50". */
  readonly shown = input.required<number>();
  /** True while the page is on its way; the numbers wait so a double click can't ask twice. */
  readonly loading = input(false);
  /** Something to add after "of 312", for the guest list's "each page you load is logged". */
  readonly note = input('');

  readonly pageChange = output<number>();
  readonly sizeChange = output<number>();

  protected readonly sizes = Constant.PAGE_SIZES;

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
  /** The furthest page the API will serve: it refuses one that starts past MAX_OFFSET rows. */
  protected readonly lastReachable = computed(() => Math.min(this.pageCount(), Math.floor(Constant.MAX_OFFSET / this.size()) + 1));
  protected readonly capped = computed(() => this.lastReachable() < this.pageCount());

  protected readonly from = computed(() => (this.shown() ? (this.page() - 1) * this.size() + 1 : 0));
  protected readonly to = computed(() => (this.shown() ? (this.page() - 1) * this.size() + this.shown() : 0));

  /** 1 … 4 5 [6] 7 8 … 20: the first, the last, and two either side of the page showing. */
  protected readonly steps = computed<Step[]>(() => {
    const last = this.lastReachable();
    const page = Math.min(this.page(), last);
    const wanted = new Set([1, last, ...[-2, -1, 0, 1, 2].map((d) => page + d)]);
    const pages = [...wanted].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
    return pages.flatMap((n, i) => (i && n - pages[i - 1] > 1 ? ['gap' as const, n] : [n]));
  });

  constructor() {
    // A page past the end (rows were removed, or the address was edited) goes to the last one that exists.
    effect(() => {
      if (!this.loading() && this.total() > 0 && !this.shown() && this.page() > this.lastReachable()) this.pageChange.emit(this.lastReachable());
    });
  }

  protected go(page: number) {
    if (this.loading() || page === this.page() || page < 1 || page > this.lastReachable()) return;
    this.pageChange.emit(page);
    // The new rows start at the top of the table, not wherever the pager was.
    this.host.nativeElement.closest('.ona-tablewrap')?.scrollIntoView({ block: 'start' });
  }

  protected setSize(value: string) {
    const size = Number(value);
    if (size !== this.size() && this.sizes.includes(size)) this.sizeChange.emit(size);
  }
}
