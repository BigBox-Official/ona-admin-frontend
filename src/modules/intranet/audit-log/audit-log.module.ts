import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Drawer } from 'primeng/drawer';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { AuditLogRoutingModule } from './audit-log-routing.module';
import { AuditLogComponent } from './audit-log.component';
import { AuditDrawerComponent } from './audit-drawer/audit-drawer.component';

@NgModule({
  declarations: [AuditLogComponent, AuditDrawerComponent],
  imports: [CommonModule, RouterLink, Drawer, SharedComponentsModule, AuditLogRoutingModule],
})
export class AuditLogModule {}
