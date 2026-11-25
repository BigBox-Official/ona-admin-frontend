import { inject, Injectable } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { ToastrService } from '../toast/toastr.service';

@Injectable({
  providedIn: 'root'
})
export class UtilityService {
  private location = inject(Location);
  private router = inject(Router);
  private toastr = inject(ToastrService);

  /** Copies text. Never log or keep what's copied: it can be a temporary password or a recovery code. */
  async copyToClipboard(content: string, responseMessage = 'Copied') {
    try {
      await navigator.clipboard.writeText(content);
      this.toastr.showInfo(responseMessage);
    } catch {
      this.toastr.showDanger("Couldn't copy. Select it and copy it yourself.");
    }
  }

  goBack() {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/']);
    }
  }
}
