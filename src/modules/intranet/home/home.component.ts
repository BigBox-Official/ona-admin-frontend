import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { AdminStatsService } from '../../../shared/services/admin/admin-stats.service';
import { relativeTime } from '../../../utils/relative-time';

/**
 * Home: what needs attention, replies in the last 7 days, and the platform totals, all from one `GET /admin/stats`
 * (counted live). It loads once with the layout; Refresh asks again. Nothing polls.
 */
@Component({
  selector: 'ona-home',
  standalone: false,
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly adminStats = inject(AdminStatsService);

  protected readonly stats = this.adminStats.stats;
  protected readonly loading = this.adminStats.loading;
  protected readonly error = this.adminStats.error;

  /** Ticks so "updated 2 min ago" stays true while the page is open. */
  private readonly now = signal(Date.now());
  protected readonly updated = computed(() => relativeTime(this.stats()?.generatedAt, this.now()));

  protected readonly replies = computed(() => {
    const guests = this.stats()?.guests;
    const coming = guests?.attendingLast7Days ?? 0;
    const declined = guests?.declinedLast7Days ?? 0;
    const total = coming + declined;
    return { coming, declined, comingPct: total ? (coming / total) * 100 : 0, declinedPct: total ? (declined / total) * 100 : 0 };
  });

  protected readonly seenPct = computed(() => {
    const users = this.stats()?.users;
    return users?.active ? Math.round((users.seenLast30Days / users.active) * 100) : 0;
  });

  constructor() {
    this.adminStats.ensureLoaded();
    interval(30_000).pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.now.set(Date.now()));
  }

  protected refresh() {
    this.adminStats.refresh();
  }
}
