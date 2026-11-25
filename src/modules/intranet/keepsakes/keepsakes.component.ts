import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Keepsakes: Prices (what each design costs per currency) and Jobs (every PDF, filtered by status). Home's "failed
 * keepsakes" link arrives with `?status=failed`, which opens Jobs already filtered.
 */
@Component({
  selector: 'ona-keepsakes',
  standalone: false,
  templateUrl: './keepsakes.component.html',
  styleUrl: './keepsakes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeepsakesComponent {
  private readonly router = inject(Router);

  readonly tab = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly current = computed<'prices' | 'jobs'>(() => this.tab() === 'jobs' || (!this.tab() && !!this.status()) ? 'jobs' : 'prices');
  protected readonly adding = signal(false);

  protected go(tab: 'prices' | 'jobs') {
    this.router.navigate([], { queryParams: { tab, status: null, page: null, size: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
