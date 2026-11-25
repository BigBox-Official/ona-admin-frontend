import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { Tooltip } from 'primeng/tooltip';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { MusicLibraryRoutingModule } from './music-library-routing.module';
import { MusicLibraryComponent } from './music-library.component';
import { TrackFormDialogComponent } from './track-form-dialog/track-form-dialog.component';

@NgModule({
  declarations: [MusicLibraryComponent, TrackFormDialogComponent],
  imports: [CommonModule, ReactiveFormsModule, Tooltip, SharedComponentsModule, MusicLibraryRoutingModule],
})
export class MusicLibraryModule {}
