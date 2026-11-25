/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Icons load in the background (see iconography.js) and fill in when they arrive; the app never waits for them.
bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
