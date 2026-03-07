/**
 * Tests for format utility functions
 */
import { describe, it, expect } from 'vitest';
import { formatINR, formatCompact, formatPct, parseNumber } from '../utils/format';

describe('formatINR', () => {
  it('formats zero correctly', () => {
    expect(formatINR(0)).toBe('₹0');
  });

  it('formats lakhs correctly', () => {
    expect(formatINR(100000)).toBe('₹1,00,000');
  });

  it('formats crores correctly', () => {
    expect(formatINR(10000000)).toBe('₹1,00,00,000');
  });

  it('formats negative value with minus sign', () => {
    expect(formatINR(-50000)).toBe('-₹50,000');
  });

  it('returns — for NaN', () => {
    expect(formatINR(NaN)).toBe('—');
  });

  it('returns — for null', () => {
    expect(formatINR(null)).toBe('—');
  });

  it('returns — for undefined', () => {
    expect(formatINR(undefined)).toBe('—');
  });

  it('handles decimals', () => {
    const result = formatINR(12345.67, 2);
    expect(result).toContain('12,345.67');
  });
});

describe('formatCompact', () => {
  it('formats crores', () => {
    expect(formatCompact(10000000)).toBe('₹1.00Cr');
  });

  it('formats lakhs', () => {
    expect(formatCompact(500000)).toBe('₹5.00L');
  });

  it('formats thousands', () => {
    expect(formatCompact(5000)).toBe('₹5.0K');
  });

  it('formats small values', () => {
    expect(formatCompact(500)).toBe('₹500');
  });

  it('formats negative crores', () => {
    expect(formatCompact(-10000000)).toBe('-₹1.00Cr');
  });

  it('returns — for null', () => {
    expect(formatCompact(null)).toBe('—');
  });
});

describe('formatPct', () => {
  it('formats percentage', () => {
    expect(formatPct(6)).toBe('6.0%');
  });

  it('formats with custom decimals', () => {
    expect(formatPct(6.123, 2)).toBe('6.12%');
  });

  it('returns — for NaN', () => {
    expect(formatPct(NaN)).toBe('—');
  });
});

describe('parseNumber', () => {
  it('parses plain number string', () => {
    expect(parseNumber('100000')).toBe(100000);
  });

  it('parses comma-formatted string', () => {
    expect(parseNumber('1,00,000')).toBe(100000);
  });

  it('returns number as-is', () => {
    expect(parseNumber(50000)).toBe(50000);
  });

  it('returns 0 for empty string', () => {
    expect(parseNumber('')).toBe(0);
  });
});
