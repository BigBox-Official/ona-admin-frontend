import { Component, Input } from '@angular/core';
import { ModalsComponent } from '../modals.component';

export type ActionsModel = {
  label: string,
  buttonClass?: string,
  action: () => void
}

@Component({
  selector: 'app-required-actions-modal',
  standalone: false,
  templateUrl: './required-actions-modal.component.html',
  styleUrl: './required-actions-modal.component.scss'
})
export class RequiredActionsModalComponent extends ModalsComponent {
  @Input() props!:{
    content: string,
    actions: ActionsModel[]
  }
}
