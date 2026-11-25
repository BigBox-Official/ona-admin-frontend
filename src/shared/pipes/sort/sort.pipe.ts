import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'sort',
  standalone: true
})
export class SortPipe implements PipeTransform {

  transform<T>(value: T[], property?: keyof T, ascending: boolean = true): T[] {
    if (!Array.isArray(value)) return value;

    return value.slice().sort((a, b) => {
      let valA = property ? a?.[property] : a;
      let valB = property ? b?.[property] : b;

      // Normalize strings for comparison
      valA = typeof valA === 'string' ? valA.toLowerCase().trim() : (valA as any);
      valB = typeof valB === 'string' ? valB.toLowerCase().trim() : (valB as any);


      if (valA == null && valB == null) return 0;

      if (valA == null) return ascending ? 1 : -1;
      if (valB == null) return ascending ? -1 : 1;

      if (valA < valB) return ascending ? -1 : 1;
      if (valA > valB) return ascending ? 1 : -1;

      return 0;
    });
  }
}
