import { formatMoney, minorPerMajor, toMinorUnits } from './format';

describe('money', () => {
  it('counts minor units the way ona-api does', () => {
    expect(minorPerMajor('NGN')).toBe(100);
    expect(minorPerMajor('usd')).toBe(100);
    expect(minorPerMajor('UGX')).toBe(1);
    expect(minorPerMajor('JPY')).toBe(1);
    expect(minorPerMajor('KWD')).toBe(1000);
  });

  it('shows minor units as money', () => {
    expect(formatMoney(600000, 'NGN')).toBe('₦6,000');
    expect(formatMoney(1050, 'NGN')).toBe('₦10.50');
    expect(formatMoney(0, 'USD')).toBe('$0');
    expect(formatMoney(8000, 'GHS')).toBe('GH₵80');
  });

  it('does not divide a zero-decimal currency by 100', () => {
    expect(formatMoney(1000, 'UGX')).toBe('UGX 1,000');
    expect(formatMoney(5000, 'JPY')).toBe('JPY 5,000');
  });

  it('turns what an admin typed into minor units', () => {
    expect(toMinorUnits('6,000', 'NGN')).toBe(600000);
    expect(toMinorUnits('10.50', 'NGN')).toBe(1050);
    expect(toMinorUnits('1000', 'UGX')).toBe(1000);
    expect(toMinorUnits('1.5', 'KWD')).toBe(1500);
  });

  it('answers NaN for something that is not an amount, so the form can refuse it', () => {
    expect(toMinorUnits('', 'NGN')).toBeNaN();
    expect(toMinorUnits('abc', 'NGN')).toBeNaN();
  });
});
