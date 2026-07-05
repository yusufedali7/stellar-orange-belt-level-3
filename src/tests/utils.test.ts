import { describe, it, expect } from 'vitest';
import { xlmToStroops, stroopsToXlm, progressPercent, isExpired, classifyError } from '../App';

describe('XLM / Stroops conversion', () => {
  it('converts 1 XLM to 10_000_000 stroops', () => {
    expect(xlmToStroops('1')).toBe(10_000_000n);
  });

  it('converts 10_000_000 stroops to 1.0000 XLM string', () => {
    expect(stroopsToXlm(10_000_000n)).toBe('1.0000');
  });

  it('handles fractional XLM correctly', () => {
    expect(xlmToStroops('1.5')).toBe(15_000_000n);
    expect(xlmToStroops('0.1')).toBe(1_000_000n);
    expect(stroopsToXlm(15_000_000n)).toBe('1.5000');
  });
});

describe('progressPercent', () => {
  it('returns 50 when raised is half of goal', () => {
    expect(progressPercent(50n, 100n)).toBe(50);
  });

  it('returns 100 when raised equals goal', () => {
    expect(progressPercent(100n, 100n)).toBe(100);
  });

  it('caps at 100 when raised exceeds goal', () => {
    expect(progressPercent(150n, 100n)).toBe(100);
  });

  it('returns 0 when goal is 0', () => {
    expect(progressPercent(50n, 0n)).toBe(0);
  });
});

describe('isExpired', () => {
  it('returns true for past deadline', () => {
    const pastDeadline = Math.floor(Date.now() / 1000) - 3600;
    expect(isExpired(pastDeadline)).toBe(true);
  });

  it('returns false for future deadline', () => {
    const futureDeadline = Math.floor(Date.now() / 1000) + 3600;
    expect(isExpired(futureDeadline)).toBe(false);
  });
});

describe('classifyError', () => {
  it('classifies wallet not found error', () => {
    expect(classifyError({ code: -4, message: 'Not found' })).toBe('WALLET_NOT_FOUND');
    expect(classifyError(new Error('Extension not installed'))).toBe('WALLET_NOT_FOUND');
  });

  it('classifies user rejected error', () => {
    expect(classifyError({ code: -3, message: 'Rejected' })).toBe('USER_REJECTED');
    expect(classifyError(new Error('User denied the request'))).toBe('USER_REJECTED');
  });

  it('classifies insufficient balance error', () => {
    expect(classifyError(new Error('Insufficient balance for this transaction'))).toBe('INSUFFICIENT_BALANCE');
    expect(classifyError(new Error('Account underfunded'))).toBe('INSUFFICIENT_BALANCE');
  });

  it('returns UNKNOWN for unrecognized errors', () => {
    expect(classifyError(new Error('Some random error'))).toBe('UNKNOWN');
    expect(classifyError('string error')).toBe('UNKNOWN');
  });
});
