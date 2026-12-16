import { NudgeStageFunnelEntity } from '../sdk/ona-api';

/** The stages of "bring them back" (ona-api DESIGN-SYNC §25), in the order people go through them. */
export const NUDGE_STAGES: { key: NudgeStageFunnelEntity['stage']; label: string; who: string; movedOn: string }[] = [
  { key: 'a', label: 'No wedding', who: 'Have an account but no wedding', movedOn: 'has a wedding' },
  { key: 'b', label: 'Nothing published', who: 'Have a wedding with nothing published', movedOn: 'has a live invitation' },
  { key: 'c', label: 'No guests', who: 'Published, with no guests', movedOn: 'has guests' },
  { key: 'd', label: 'Invitations not sent', who: 'Added guests but sent no links', movedOn: 'has sent a link or had an open-link reply' },
];

/** The last email's one-tap answers, worded as the email words them. */
export const NUDGE_ANSWERS = [
  { key: 'later', label: 'Not ready yet' },
  { key: 'other', label: 'Using something else' },
  { key: 'confusing', label: 'Something was confusing' },
  { key: 'changed', label: 'Plans changed' },
];

export const NUDGE_PERIODS = [30, 90, 365];
export const NUDGE_PERIOD = 90;

/** "3 of 12 · 25%". The counts stay beside the percentage because the held-back group is small. Nobody to count is "—". */
export function share(part: number, whole: number): string {
  return whole ? `${part} of ${whole} · ${Math.round((part / whole) * 100)}%` : '—';
}

/** Whether there is anything at all to tabulate. */
export function nothingToShow(stages: NudgeStageFunnelEntity[]): boolean {
  return stages.every((s) => !s.sent.people && !s.holdout.people && !s.sent.emails && !s.answers.some((a) => a.count));
}
