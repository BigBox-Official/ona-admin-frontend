import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { AuditLogRoutingModule } from './audit-log-routing.module';
import { AuditLogComponent } from './audit-log.component';

@NgModule({
  declarations: [AuditLogComponent],
  imports: [CommonModule, SharedComponentsModule, AuditLogRoutingModule],
})
export class AuditLogModule {}
