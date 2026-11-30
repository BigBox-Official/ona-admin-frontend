import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { AppVersionsRoutingModule } from './app-versions-routing.module';
import { AppVersionsComponent } from './app-versions.component';
import { VersionDialogComponent } from './version-dialog/version-dialog.component';

@NgModule({
  declarations: [AppVersionsComponent, VersionDialogComponent],
  imports: [CommonModule, ReactiveFormsModule, SharedComponentsModule, AppVersionsRoutingModule],
})
export class AppVersionsModule {}
