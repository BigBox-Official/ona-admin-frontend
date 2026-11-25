import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconifyComponent } from '../../iconography/iconify/iconify.component';

@Component({
  selector: 'loading-icon',
  imports: [IconifyComponent],
  templateUrl: './loading-icon.component.html',
  styleUrl: './loading-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadingIconComponent {
  readonly size = input(0);
}
