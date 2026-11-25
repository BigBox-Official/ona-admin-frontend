import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NetworkMonitorService } from 'ngx-network-monitor';
import { environment } from '../../../../environments/environment';
import { IconifyComponent } from '../../iconography/iconify/iconify.component';

@Component({
  selector: 'app-network-indicator',
  templateUrl: './network-indicator.component.html',
  imports: [IconifyComponent],
  styleUrl: './network-indicator.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NetworkIndicatorComponent {
  private readonly networkMonitor = inject(NetworkMonitorService);

  protected readonly connection = signal<'ONLINE' | 'SLOW' | 'OFFLINE'>('ONLINE');
  protected readonly isUnderMaintenance = computed(() => environment.undergoing_deployment);

  constructor() {
    this.networkMonitor.networkStatus$.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(status => {
      if (!status.online) {
        this.connection.set('OFFLINE');
      } else if (status.poorConnection) {
        this.connection.set('SLOW');
      } else {
        this.connection.set('ONLINE');
      }
    });
  }
}
