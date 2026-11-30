import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { Tooltip } from 'primeng/tooltip';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { NoticesRoutingModule } from './notices-routing.module';
import { NoticesComponent } from './notices.component';
import { NoticeEditorDialogComponent } from './notice-editor-dialog/notice-editor-dialog.component';
import { MaintenanceDialogComponent } from './maintenance-dialog/maintenance-dialog.component';

@NgModule({
  declarations: [NoticesComponent, NoticeEditorDialogComponent, MaintenanceDialogComponent],
  imports: [CommonModule, ReactiveFormsModule, Tooltip, SharedComponentsModule, NoticesRoutingModule],
})
export class NoticesModule {}
