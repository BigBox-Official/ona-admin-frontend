export type MessageStatus = 'new' | 'read' | 'done';
export type MessageTopic = 'wedding' | 'payment' | 'account' | 'privacy' | 'press' | 'support' | 'other';

export const MESSAGE_TOPICS: Record<MessageTopic, string> = {
  wedding: 'My wedding', payment: 'Payments', account: 'My account', privacy: 'Privacy', press: 'Press', support: 'Support', other: 'Something else',
};

export const MESSAGE_STATUS: Record<MessageStatus, { tone: string; label: string }> = {
  new: { tone: 'blue', label: 'New' },
  read: { tone: 'grey', label: 'Read' },
  done: { tone: 'ok', label: 'Done' },
};

/** Under this reCAPTCHA score (0 a bot, 1 a person) a message gets a quiet spam hint. */
export const SPAM_BELOW = 0.5;

export const isLikelySpam = (score: number | null | undefined): boolean => score !== null && score !== undefined && score < SPAM_BELOW;
