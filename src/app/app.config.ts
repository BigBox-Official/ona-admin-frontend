import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { SECURE_STORAGE_CONFIG, StorageConfig } from 'ngx-secure-storage';
import { providePrimeNG } from 'primeng/config';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { provideApiConfiguration } from '../sdk/ona-api';
import { HttpInterceptorService } from '../shared/services/interceptors/http-interceptor/http-interceptor.service';
import { ThemeService } from '../shared/services/theme/theme.service';
import { OnaPreset } from '../utils/primeng/ona-preset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({
      anchorScrolling: 'enabled',
      scrollPositionRestoration: 'enabled'
    })),
    provideHttpClient(withInterceptorsFromDi()),
    { provide: HTTP_INTERCEPTORS, useClass: HttpInterceptorService, multi: true },
    provideApiConfiguration(environment.apiBaseURL),
    {
      provide: SECURE_STORAGE_CONFIG, useValue: {
        encryptionKey: environment.localStoreEncryptionKey,
        prefix: '_ona_',
        disableInDev: true
      } as StorageConfig
    },
    providePrimeNG({
      theme: {
        preset: OnaPreset,
        options: {
          darkModeSelector: '.ona-dark',
          cssLayer: { name: 'primeng', order: 'bootstrap, primeng, app' }
        }
      }
    }),
    provideAppInitializer(() => inject(ThemeService).init()),
  ]
};
