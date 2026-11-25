import { Component, Input } from '@angular/core';
import { ModalsComponent } from '../modals.component';

@Component({
  selector: 'app-success-modal',
  standalone: false,
  templateUrl: './success-modal.component.html',
  styleUrl: './success-modal.component.scss'
})
export class SuccessModalComponent extends ModalsComponent {
    @Input() props?:{
      onSuccess: () => void,
      content?: string
    }
}
