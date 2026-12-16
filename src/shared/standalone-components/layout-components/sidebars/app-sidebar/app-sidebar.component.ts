import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AdminStatsService } from '../../../../services/admin/admin-stats.service';
import { AuthenticationService } from '../../../../services/authentication/authentication.service';
import { UnreadMessagesService } from '../../../../services/messages/unread-messages.service';
import { ThemeChoice, ThemeService } from '../../../../services/theme/theme.service';
import { DialogComponent } from '../../../dialog/dialog.component';
import { SecurityDialogComponent } from '../../../security-dialog/security-dialog.component';
import { IconifyComponent } from '../../../iconography/iconify/iconify.component';
import { AppLogoComponent } from '../../../logos/app-logo/app-logo.component';

@Component({
  selector: 'ona-app-sidebar',
  imports: [RouterLink, RouterLinkActive, IconifyComponent, AppLogoComponent, DialogComponent, SecurityDialogComponent],
  templateUrl: './app-sidebar.component.html',
  styleUrl: './app-sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppSidebarComponent {
  private readonly auth = inject(AuthenticationService);
  private readonly adminStats = inject(AdminStatsService);
  private readonly unreadMessages = inject(UnreadMessagesService);
  protected readonly theme = inject(ThemeService);

  protected readonly securityOpen = signal(false);
  protected readonly signOutOpen = signal(false);

  /** The blue count on Accounts and Weddings (how many are suspended) and on Messages (how many are new). */
  protected readonly counts = computed<Record<string, number>>(() => ({
    '/accounts': this.adminStats.suspendedAccounts(),
    '/weddings': this.adminStats.suspendedWeddings(),
    '/messages': this.unreadMessages.count(),
  }));

  protected readonly countNoun: Partial<Record<string, string>> = { '/messages': 'new' };

  protected readonly items = [
    { label: 'Home', path: '/', icon: 'lucide:house', exact: true },
    { label: 'Messages', path: '/messages', icon: 'lucide:mail', exact: false },
    { label: 'Bring them back', path: '/bring-them-back', icon: 'lucide:mail-plus', exact: false },
    { label: 'Accounts', path: '/accounts', icon: 'lucide:users', exact: false },
    { label: 'Weddings', path: '/weddings', icon: 'lucide:heart', exact: false },
    { label: 'Music library', path: '/music', icon: 'lucide:music', exact: false },
    { label: 'Keepsakes', path: '/keepsakes', icon: 'lucide:tag', exact: false },
    { label: 'Notices', path: '/notices', icon: 'lucide:megaphone', exact: false },
    { label: 'App versions', path: '/app-versions', icon: 'lucide:smartphone', exact: false },
    { label: 'Payments', path: '/payments', icon: 'lucide:credit-card', exact: false },
    { label: 'Audit log', path: '/audit-log', icon: 'lucide:scroll-text', exact: false },
  ];

  protected readonly themeLabels: Record<ThemeChoice, string> = { system: 'System', light: 'Light', dark: 'Dark' };

  protected readonly name = computed(() => {
    const user = this.auth.user();
    return user?.name || user?.email || 'Admin';
  });

  protected readonly initials = computed(() => {
    const words = this.name().split(/[\s@.]+/).filter(Boolean);
    return ((words[0]?.[0] ?? 'A') + (words.length > 1 ? words[1][0] : (words[0]?.[1] ?? ''))).toUpperCase();
  });

  protected signOut() {
    this.signOutOpen.set(false);
    this.auth.signOut();
  }
}
