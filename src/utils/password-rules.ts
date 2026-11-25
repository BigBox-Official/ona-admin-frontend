export interface PasswordRule { key: string; label: string; ok: boolean; }

const COMMON_START = /^(password|ona|qwerty|123456|letmein|admin)/i;

/**
 * The rules shown live as an admin types a new password. The API has the last word (`422 WEAK_PASSWORD`, which checks a
 * real list of common and leaked passwords and the account's own name): these only catch the obvious ones early.
 * `identifier` is what they signed in with (email or phone); `name` is known once the session has started.
 */
export function passwordRules(value: string, identifier = '', name = ''): PasswordRule[] {
  const lower = value.toLowerCase();
  const local = identifier.split('@')[0].toLowerCase();
  const digits = identifier.replace(/\D/g, '');
  const usesName = name.toLowerCase().split(/\s+/).some((word) => word.length >= 3 && lower.includes(word));
  const usesContact = usesName || (local.length >= 3 && lower.includes(local)) || (digits.length >= 6 && value.replace(/\D/g, '').includes(digits));

  return [
    { key: 'len', label: 'At least 12 characters', ok: value.length >= 12 },
    { key: 'common', label: 'Not a common or leaked password', ok: value.length >= 6 && !COMMON_START.test(value) },
    { key: 'name', label: "Doesn't contain your name or email", ok: value.length > 0 && !usesContact },
  ];
}

export const allRulesMet = (rules: PasswordRule[]) => rules.every((rule) => rule.ok);
