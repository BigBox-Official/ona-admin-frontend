import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { SecureStorageService } from 'ngx-secure-storage';
import { Store } from '../../../utils/constants/stores';

export type ThemeChoice = 'system' | 'light' | 'dark';

const CHOICES: ThemeChoice[] = ['system', 'light', 'dark'];

/**
 * The System / Light / Dark switch, saved per browser. The tokens read `data-ui` on <html> (and follow the OS for
 * "system" with a media query, no script needed). PrimeNG needs to know whether it's dark right now, so the
 * `ona-dark` class on <html> follows the resolved choice.
 */
@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private storage = inject(SecureStorageService);
  private document = inject(DOCUMENT);

  readonly choice = signal<ThemeChoice>('system');
  readonly choices = CHOICES;

  /** Run once at start-up (provideAppInitializer), before the first paint. */
  init() {
    const saved = this.storage.retrieve(Store.THEME);
    this.choice.set(CHOICES.includes(saved) ? saved : 'system');
    this.apply();

    // "System" follows the OS live.
    this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', () => this.apply());
  }

  set(choice: ThemeChoice) {
    this.choice.set(choice);
    this.storage.store(Store.THEME, choice);
    this.apply();
  }

  private apply() {
    const root = this.document.documentElement;
    const choice = this.choice();
    const osDark = !!this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)').matches;

    root.dataset['ui'] = choice;
    root.classList.toggle('ona-dark', choice === 'dark' || (choice === 'system' && osDark));
  }
}
