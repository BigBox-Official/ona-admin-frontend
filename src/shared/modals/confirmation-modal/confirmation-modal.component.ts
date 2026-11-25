import { Component, EventEmitter, Input, Output } from '@angular/core';
import {ModalsComponent} from '../modals.component';

@Component({
  selector: 'app-confirmation-modal',
  standalone: false,
  templateUrl: './confirmation-modal.component.html',
  styleUrl: './confirmation-modal.component.scss'
})
export class ConfirmationModalComponent extends ModalsComponent {
  @Input() props!:{
    content: string,
    onConfirm?: () => {},
    confirmLabel: string,
    onCancel?: () => {},
    cancelLabel: string,
  }
  @Output() onConfirm = new EventEmitter();
  @Output() onCancel = new EventEmitter();

  cancel(){
    !!(this.props.onCancel) && this.props.onCancel();

    this.onCancel.emit();
  }

  confirm(){
    !!(this.props.onConfirm) && this.props.onConfirm();

    this.onConfirm.emit();
  }
}
