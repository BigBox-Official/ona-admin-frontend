import { HttpErrorResponse } from '@angular/common/http';
import { PaginationMeta } from '../../../sdk/ona-api';

/** `{ success: false, statusCode, code, message, field?, retryAfter? }`: the API's error body. `message` is written for the admin. */
export interface ApiErrorBody {
  success?: false;
  statusCode?: number;
  code?: string;
  message?: string;
  field?: string;
  retryAfter?: number;
}

/** What every failed request becomes. Show `message` as it is; never show `code` or a stack trace. */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly field?: string;
  /** Seconds, on `429 SIGN_IN_LOCKED`. */
  readonly retryAfter?: number;

  constructor(init: { statusCode: number; code: string; message: string; field?: string; retryAfter?: number }) {
    super(init.message);
    this.name = 'ApiError';
    this.statusCode = init.statusCode;
    this.code = init.code;
    this.field = init.field;
    this.retryAfter = init.retryAfter;
  }

  /** `Retry-After` in seconds, if the API sent it as a header instead of in the body. */
  private static retryAfterHeader(error: HttpErrorResponse): number | undefined {
    const seconds = Number(error.headers?.get('Retry-After'));
    return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
  }

  /** The error body as an object. Endpoints that return 204 are generated with a text response type, so theirs arrives as a string. */
  private static bodyOf(error: HttpErrorResponse): ApiErrorBody {
    const raw: unknown = error.error;
    if (raw && typeof raw === 'object') return raw as ApiErrorBody;
    if (typeof raw === 'string') {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as ApiErrorBody;
      } catch { /* not JSON: use the fallback messages */ }
    }
    return {};
  }

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) return error;

    if (error instanceof HttpErrorResponse) {
      const body = ApiError.bodyOf(error);

      if (error.status === 0) {
        return new ApiError({
          statusCode: 0, code: 'NETWORK_ERROR',
          message: "Couldn't reach Ona. Check your connection and try again."
        });
      }

      return new ApiError({
        statusCode: body.statusCode ?? error.status,
        code: body.code ?? (error.status >= 500 ? 'SERVER_ERROR' : 'REQUEST_FAILED'),
        message: body.message ?? (error.status >= 500
          ? 'Something went wrong on our side. Try again in a moment.'
          : 'That request failed. Try again.'),
        field: body.field,
        retryAfter: body.retryAfter ?? ApiError.retryAfterHeader(error),
      });
    }

    return new ApiError({ statusCode: 0, code: 'UNKNOWN', message: 'Something went wrong. Try again.' });
  }
}

/** A page of a cursor list: "Showing N of total" and "Load 25 more". */
export interface Page<T> {
  items: T[];
  pagination: PaginationMeta;
}
