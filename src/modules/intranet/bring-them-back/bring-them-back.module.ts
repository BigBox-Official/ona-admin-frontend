import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Tooltip } from 'primeng/tooltip';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { BringThemBackRoutingModule } from './bring-them-back-routing.module';
import { BringThemBackComponent } from './bring-them-back.component';
import { NudgeCommentsComponent } from './nudge-comments/nudge-comments.component';

@NgModule({
  declarations: [BringThemBackComponent, NudgeCommentsComponent],
  imports: [CommonModule, Tooltip, SharedComponentsModule, BringThemBackRoutingModule],
})
export class BringThemBackModule {}
