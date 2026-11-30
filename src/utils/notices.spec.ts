import { compareVersions, dismissText, fromLagosInput, isVersion, noticeWhere, snoozeText, toLagosInput } from './notices';

describe('notices helpers', () => {
  it('reads versions written x.y.z only', () => {
    expect(isVersion('1.4.0')).toBe(true);
    expect(['1.4', '1.4.0.1', 'v1.4.0', '1.4.x', ''].some(isVersion)).toBe(false);
  });

  it('compares versions as numbers, not text', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('0.9.9', '1.0.0')).toBeLessThan(0);
  });

  it('converts Lagos time to UTC and back', () => {
    expect(fromLagosInput('2026-11-29T02:00')).toBe('2026-11-29T01:00:00.000Z');
    expect(toLagosInput('2026-11-29T01:00:00.000Z')).toBe('2026-11-29T02:00');
    expect(fromLagosInput('')).toBeNull();
  });

  it('says snoozes in days when they are whole days', () => {
    expect(snoozeText(72)).toBe('3 days');
    expect(snoozeText(24)).toBe('1 day');
    expect(snoozeText(5)).toBe('5 hours');
    expect(dismissText({ dismiss: 'snooze', snoozeHours: 168 })).toBe('Comes back after 7 days');
  });

  it('says where a notice shows', () => {
    expect(noticeWhere({ platforms: ['ios', 'android', 'web'] as never, beforeSignIn: false })).toBe('All apps');
    expect(noticeWhere({ platforms: ['ios', 'web'] as never, beforeSignIn: true })).toBe('iPhone · Web, also before sign-in');
  });
});
