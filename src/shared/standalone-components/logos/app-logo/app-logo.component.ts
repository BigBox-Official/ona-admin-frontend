import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The Ona strips, the wordmark and the gold ADMIN tag. `tone` is the background it sits on. */
@Component({
  selector: 'app-logo',
  templateUrl: './app-logo.component.html',
  styleUrl: './app-logo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
})
export class AppLogoComponent {
  readonly tone = input<'side' | 'page'>('side');
}
