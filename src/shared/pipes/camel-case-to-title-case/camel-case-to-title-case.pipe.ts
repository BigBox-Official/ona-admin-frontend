import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'camelCaseToTitleCase',
  standalone: true
})
export class CamelCaseToTitleCasePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    // 1. Insert a space before each uppercase letter (except the first one)
    const spaced = value.replace(/([a-z])([A-Z])/g, '$1 $2');

    // 2. Capitalize the first letter of each word and convert the rest to lowercase
    return spaced.replaceAll('_', '_').replace(/\w\S*/g, (word) => {
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    });
  }
}
