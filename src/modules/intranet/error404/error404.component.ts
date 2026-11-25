import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ona-error404',
  standalone: false,
  templateUrl: './error404.component.html',
  styleUrl: './error404.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Error404Component {}
