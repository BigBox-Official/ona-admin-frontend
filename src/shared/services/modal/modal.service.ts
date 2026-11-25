import { Injectable } from '@angular/core';
import { NgbModal, NgbModalOptions, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';

@Injectable({
  providedIn: 'root'
})
export class ModalService {
  modalRef?:NgbModalRef;

  constructor(private modalService: NgbModal) { }

  openModal<P = object | null>(content: any, props?: P, options?: NgbModalOptions & {disableDismiss?:boolean}): NgbModalRef {
    const modal: NgbModalRef = this.modalService.open(content, {
      centered: true, ...(options?.disableDismiss ? {beforeDismiss: () => false} : {}), ...options
    });
    try {
      modal.componentInstance.props = props;
    } catch (error) { console.log(error); }

    this.modalRef = modal;

    return modal;
  }

  close() {
    this.modalRef?.close()
  }

  closeAll() {
    this.close();
    this.modalService.dismissAll();
  }
}
