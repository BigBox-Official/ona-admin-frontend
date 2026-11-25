import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder: the screen itself is built in a later milestone (docs/BUILD-PLAN.md). */
@Component({
  selector: 'ona-music-library',
  standalone: false,
  templateUrl: './music-library.component.html',
  styleUrl: './music-library.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MusicLibraryComponent {}
