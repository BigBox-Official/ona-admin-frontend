import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A Lucide icon, drawn by the self-hosted Iconify script (see src/iconography.js).
 * `<iconify name="lucide:house" />`. Icons are decoration: put the meaning in a label or `aria-label` on the button.
 */
@Component({
  selector: 'iconify',
  templateUrl: './iconify.component.html',
  styleUrl: './iconify.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconifyComponent {
  readonly name = input.required<string>();
  readonly classNames = input('');
  readonly size = input<number | string>(0);

  protected readonly style = computed(() => this.size() ? `font-size: ${this.size()}px;` : '');
}
