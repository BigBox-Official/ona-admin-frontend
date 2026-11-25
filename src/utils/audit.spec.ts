import { AuditLogEntity } from '../sdk/ona-api';
import { AUDIT_OPERATIONS, auditSentence, auditTitle } from './audit';

const entry = (operation: string, meta: Record<string, unknown>): AuditLogEntity =>
  ({ id: 'a1', action: 'admin', operation, meta, at: '2026-11-24T10:00:00Z' }) as unknown as AuditLogEntity;

describe('audit sentences', () => {
  it('never throws on a meta that is not the shape expected (it once froze the audit log pager)', () => {
    expect(() => auditSentence(entry('music.updated', { fields: 'title' }))).not.toThrow();
    expect(auditSentence(entry('music.updated', { fields: 'title' }))).toBe('Changed: title');
    expect(auditSentence(entry('music.updated', { fields: ['title', 'version'] }))).toBe('Changed: title, version');
    expect(() => auditSentence({ ...entry('x', {}), meta: null } as unknown as AuditLogEntity)).not.toThrow();
  });

  it('reads both shapes of a guest list look', () => {
    expect(auditSentence(entry('wedding.guests_viewed', { total: 130, searched: false, includeRemoved: false }))).toBe('130 parties in the list');
    expect(auditSentence(entry('wedding.guests_viewed', { total: 1, searched: true, includeRemoved: true }))).toBe('1 party in the list · searched · with removed');
    expect(auditSentence(entry('wedding.guests_viewed', { parties: 25 }))).toBe('25 parties on the page');
  });

  it('says which provider took a currency', () => {
    expect(auditSentence(entry('payment_currency.set', { currency: 'GHS', provider: 'flutterwave', from: 'paystack' }))).toBe('GHS: Paystack → Flutterwave');
    expect(auditSentence(entry('payment_currency.set', { currency: 'GHS', provider: 'paystack', from: null }))).toBe('GHS: default → Paystack');
    expect(auditSentence(entry('payment_currency.set', { currency: 'GHS', provider: 'paystack' }))).toBe('GHS: Paystack');
    expect(auditSentence(entry('payment_currency.removed', { currency: 'GHS', from: 'stripe' }))).toBe('GHS back to the default (was Stripe)');
  });

  it('describes a refund request in the buyer-facing money', () => {
    expect(auditSentence(entry('wedding.keepsake_refund_requested', { design: 'signature', amount: 200000, currency: 'NGN', provider: 'paystack', partial: true })))
      .toBe('signature · ₦2,000 from Paystack · part of the payment');
  });
});

describe('audit titles', () => {
  it('labels the operations admins can do, including payments and refunds', () => {
    for (const operation of ['payment_currency.set', 'payment_currency.removed', 'wedding.keepsake_refund_requested']) {
      expect(AUDIT_OPERATIONS[operation]).toBeTruthy();
    }
    expect(auditTitle(entry('payment_currency.set', {}))).toBe('Payment provider chosen');
  });
});
