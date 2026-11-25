import { Directive, inject } from '@angular/core';
import { Drawer } from 'primeng/drawer';

/** What can take focus inside a drawer: its close button comes first, then its links and buttons. */
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard behaviour for a PrimeNG drawer (`<p-drawer onaDrawerFocus>`), which doesn't do these itself:
 * - when it opens, focus moves into it (PrimeNG traps Tab inside an open drawer but leaves focus on the page behind the
 *   dark mask), and when it closes, focus goes back to whatever opened it, as `ona-dialog` does;
 * - Escape closes it through the drawer's own `close`, so the page is told. (PrimeNG's own Escape, with focus inside the
 *   drawer, only hides it without saying so, and the page and the drawer then disagree.) A dialog open on top keeps the key.
 */
@Directive({ selector: 'p-drawer[onaDrawerFocus]' })
export class DrawerFocusDirective {
  constructor() {
    const drawer = inject(Drawer);
    let opener: HTMLElement | null = null;

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('.p-dialog')) return;
      event.stopPropagation();
      drawer.close(event);
    };

    drawer.onShow.subscribe(() => {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      document.addEventListener('keydown', onKeydown, true);
      // After the content has been drawn.
      setTimeout(() => {
        const container = drawer.containerViewChild?.nativeElement as HTMLElement | undefined;
        (container?.querySelector<HTMLElement>(FOCUSABLE) ?? container)?.focus();
      });
    });

    drawer.onHide.subscribe(() => {
      document.removeEventListener('keydown', onKeydown, true);
      const back = opener;
      opener = null;
      // The opener may have gone (a row that was reloaded): then focus stays where the browser puts it.
      setTimeout(() => { if (back?.isConnected) back.focus(); });
    });
  }
}
