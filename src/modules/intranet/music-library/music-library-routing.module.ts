import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MusicLibraryComponent } from './music-library.component';

const routes: Routes = [
  { path: '', component: MusicLibraryComponent, title: 'Music library | Ona Admin' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MusicLibraryRoutingModule {}
