/**
 * Indian number formatting utilities
 */

/**
 * Format a number using Indian locale (e.g. ₹1,00,000)
 */
export function formatINR(value, decimals = 0) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sign}₹${formatted}`;
}

/**
 * Format to compact Indian notation (₹1.2Cr, ₹45L, ₹3.5K)
 */
export function formatCompact(value) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)}L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}K`;
  return `${sign}₹${abs.toFixed(0)}`;
}

/**
 * Format percentage
 */
export function formatPct(value, decimals = 1) {
  if (value === null || value === undefined || isNaN(value)) return '—';
  return `${Number(value).toFixed(decimals)}%`;
}

/**
 * Parse a possibly comma-formatted number string to float
 */
export function parseNumber(str) {
  if (typeof str === 'number') return str;
  return parseFloat(str.replace(/,/g, '')) || 0;
}
