import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'underscoreToSpace',
  standalone: true,
})
export class UnderscoreToSpacePipe implements PipeTransform {

  transform(value: any, textCase: 'titleCase' | '' = ''): string {
    if (!value || typeof value !== 'string') {
      return value || '';
    }

    let result = value.replace(/_/g, ' ');

    if (textCase === 'titleCase') {
      result = result
        .toLowerCase()
        .replace(/\b\w/g, char => char.toUpperCase());
    }

    return result;
  }

}
