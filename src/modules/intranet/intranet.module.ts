import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { IntranetRoutingModule } from './intranet-routing.module';
import { SharedComponentsModule } from '../../shared/shared-components/shared-components.module';
import { Error404Component } from './error404/error404.component';

@NgModule({
  declarations: [Error404Component],
  imports: [CommonModule, RouterLink, SharedComponentsModule, IntranetRoutingModule],
})
export class IntranetModule {}
