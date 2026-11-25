import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NetworkIndicatorComponent } from '../shared/standalone-components/components/network-indicator/network-indicator.component';
import { ToastrComponent } from '../shared/standalone-components/toastr/toastr.component';

@Component({
  selector: 'root',
  imports: [RouterOutlet, NetworkIndicatorComponent, ToastrComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {}
