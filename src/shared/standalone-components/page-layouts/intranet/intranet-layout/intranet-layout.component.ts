import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MaintenanceService } from '../../../../services/maintenance/maintenance.service';
import { UnreadMessagesService } from '../../../../services/messages/unread-messages.service';
import { IconifyComponent } from '../../../iconography/iconify/iconify.component';
import { AdminStatsService } from '../../../../services/admin/admin-stats.service';
import { AppHeaderComponent } from '../../../layout-components/headers/app-header/app-header.component';
import { AppSidebarComponent } from '../../../layout-components/sidebars/app-sidebar/app-sidebar.component';

@Component({
  selector: 'ona-intranet-layout',
  imports: [AppHeaderComponent, RouterOutlet, RouterLink, AppSidebarComponent, IconifyComponent],
  templateUrl: './intranet-layout.component.html',
  styleUrl: './intranet-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IntranetLayoutComponent {
  protected readonly maintenance = inject(MaintenanceService);

  constructor() {
    // One load of the platform numbers: the sidebar's suspended counts, and Home shows the same copy.
    inject(AdminStatsService).ensureLoaded();
    // Then, one after the other, whether maintenance mode is on (the bar every page shows while it is).
    this.maintenance.ensureLoaded();
    // And how many contact messages are new (the sidebar's badge).
    inject(UnreadMessagesService).ensureLoaded();
  }
}
