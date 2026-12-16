import { describe, expect, it } from 'vitest';
import { nothingToShow, share } from './nudges';

const empty = { stage: 'a' as const, sent: { people: 0, emails: 0, cameBackWithin7Days: 0, movedOn: 0, stopped: 0 }, holdout: { people: 0, movedOn: 0 }, answers: [] };

describe('nudge funnel', () => {
  it('keeps the counts beside a rate', () => {
    expect(share(3, 12)).toBe('3 of 12 · 25%');
    expect(share(0, 4)).toBe('0 of 4 · 0%');
    expect(share(0, 0)).toBe('—');
  });

  it('treats held-back people as something to show', () => {
    expect(nothingToShow([empty])).toBe(true);
    expect(nothingToShow([{ ...empty, holdout: { people: 1, movedOn: 0 } }])).toBe(false);
  });
});
