import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import * as QRCode from 'qrcode';

/**
 * A QR code drawn right here from the text it's given (the `otpauth://` link). Nothing is sent to a QR service, and
 * nothing is logged. White quiet zone and dark squares in both themes, so every authenticator app can read it.
 */
@Component({
  selector: 'ona-qr-code',
  templateUrl: './qr-code.component.html',
  styleUrl: './qr-code.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeComponent {
  readonly value = input.required<string>();
  readonly label = input('QR code for setting up Ona Admin in your authenticator app');

  protected readonly quiet = 3;

  private readonly matrix = computed(() => QRCode.create(this.value(), { errorCorrectionLevel: 'M' }).modules);
  protected readonly size = computed(() => this.matrix().size);
  protected readonly box = computed(() => `${-this.quiet} ${-this.quiet} ${this.size() + this.quiet * 2} ${this.size() + this.quiet * 2}`);

  protected readonly path = computed(() => {
    const modules = this.matrix();
    let d = '';
    for (let row = 0; row < modules.size; row++) {
      for (let col = 0; col < modules.size; col++) {
        if (modules.get(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return d;
  });
}
