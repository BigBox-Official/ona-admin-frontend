import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The title row at the top of every screen: the heading, an optional line under it, and actions on the right (projected). */
@Component({
  selector: 'ona-page-head',
  templateUrl: './page-head.component.html',
  styleUrl: './page-head.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeadComponent {
  readonly title = input.required<string>();
  readonly sub = input('');
}
