import { describe, expect, it } from 'vitest';
import { isLikelySpam } from './messages';

describe('isLikelySpam', () => {
  it('flags a low reCAPTCHA score only', () => {
    expect(isLikelySpam(0.1)).toBe(true);
    expect(isLikelySpam(0.5)).toBe(false);
    expect(isLikelySpam(0.9)).toBe(false);
  });
  it('says nothing when the check was skipped', () => {
    expect(isLikelySpam(null)).toBe(false);
  });
});
