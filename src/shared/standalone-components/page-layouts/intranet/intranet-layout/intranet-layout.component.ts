import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AdminStatsService } from '../../../../services/admin/admin-stats.service';
import { AppHeaderComponent } from '../../../layout-components/headers/app-header/app-header.component';
import { AppSidebarComponent } from '../../../layout-components/sidebars/app-sidebar/app-sidebar.component';

@Component({
  selector: 'ona-intranet-layout',
  imports: [AppHeaderComponent, RouterOutlet, AppSidebarComponent],
  templateUrl: './intranet-layout.component.html',
  styleUrl: './intranet-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IntranetLayoutComponent {
  constructor() {
    // One load of the platform numbers: the sidebar's suspended counts, and Home shows the same copy.
    inject(AdminStatsService).ensureLoaded();
  }
}
