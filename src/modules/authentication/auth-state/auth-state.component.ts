import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

type AuthState = 'access-removed' | 'suspended';

/** The two dead ends: admin access removed while signed in, and a suspended account (only after a correct password). */
@Component({
  selector: 'ona-auth-state',
  standalone: false,
  templateUrl: './auth-state.component.html',
  styleUrl: './auth-state.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthStateComponent {
  protected readonly state: AuthState = inject(ActivatedRoute).snapshot.data['state'];
}
