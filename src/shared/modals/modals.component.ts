import {Component, Input, Type} from '@angular/core';
import {NgbActiveModal, NgbModalUpdatableOptions} from '@ng-bootstrap/ng-bootstrap';

@Component({
  selector: 'ona-modals',
  standalone: false,
  templateUrl: './modals.component.html',
  styleUrl: './modals.component.scss',
})
export class ModalsComponent {
  @Input() title!: string;
  @Input() body!: Type<any>;

  constructor(public activeModal: NgbActiveModal) {}

  public close(): void {
    this.activeModal.close();
  }

  public update(options:NgbModalUpdatableOptions) {
    this.activeModal.update(options)
  }
}
