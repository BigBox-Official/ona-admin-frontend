import { map, OperatorFunction } from 'rxjs';
import { PaginationMeta } from '../sdk/ona-api';
import { Page } from './types/models/api.model';

// The API wraps every success in `{ success, statusCode, message, data, pagination? }`. These two operators
// are the one place it's unwrapped, so services and components only ever see `data` (or a Page).

export const unwrap = <T>(): OperatorFunction<{ data?: T }, T> =>
  map((response) => response.data as T);

export const unwrapPage = <T>(): OperatorFunction<{ data?: T[]; pagination?: PaginationMeta }, Page<T>> =>
  map((response) => ({
    items: response.data ?? [],
    pagination: response.pagination ?? { total: 0, limit: 0, hasNextPage: false },
  }));
