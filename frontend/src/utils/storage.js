/**
 * storage.js
 * ==========
 * Single-key localStorage persistence for all calculator state.
 *
 * Schema stored under STORAGE_KEY:
 * {
 *   v: 1,                          // schema version for future migrations
 *   monthly_expense:    number,  // lifestyle expenses — inflation applied
 *   emis: [{ id, label, amount, from_year, to_year }], // time-bound fixed EMIs — no inflation
 *   monthly_income:     number,
 *   income_growth_type: 'percentage' | 'absolute',
 *   income_growth_value: number,
 *   inflation_rate:     number,
 *   return_rate:        number,
 *   current_networth:   number,
 *   income_stop_year:   number,
 *   projection_years:   number,
 *   big_expenses: [{ id, name, year, amount }],   // one-off future expenses
 *   big_incomes:  [{ id, name, year, amount }],   // one-off future windfalls
 *   expense_resets: [{ id, label, year, monthly_expense }], // lifestyle changes
 * }
 *
 * Rules:
 *   - One key only. Each save fully replaces the previous value.
 *   - Never throws — all errors are silently swallowed so a corrupted
 *     localStorage entry never crashes the app.
 */

const STORAGE_KEY = 'ffcalc_state';
const SCHEMA_VERSION = 1;

/**
 * Persist the full inputs object to localStorage.
 * Called after every user change (debounced by the hook).
 *
 * @param {object} state - full inputs object
 */
export function saveState(state) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ v: SCHEMA_VERSION, ...state }),
    );
  } catch {
    // storage full or private-browsing restriction — ignore
  }
}

/**
 * Load persisted state from localStorage.
 * Returns null if nothing is stored, storage is unavailable,
 * JSON is corrupt, or schema version doesn't match.
 *
 * @returns {object|null}
 */
export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== SCHEMA_VERSION) return null;
    const { v: _v, ...rest } = parsed; // strip internal version key
    return rest;
  } catch {
    return null;
  }
}

/**
 * Wipe persisted state (e.g. "Reset to defaults" button).
 */
export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}
