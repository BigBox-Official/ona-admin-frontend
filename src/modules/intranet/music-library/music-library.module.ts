import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedComponentsModule } from '../../../shared/shared-components/shared-components.module';
import { MusicLibraryRoutingModule } from './music-library-routing.module';
import { MusicLibraryComponent } from './music-library.component';

@NgModule({
  declarations: [MusicLibraryComponent],
  imports: [CommonModule, SharedComponentsModule, MusicLibraryRoutingModule],
})
export class MusicLibraryModule {}
