import React, { useState, useEffect, useCallback, memo } from 'react';
import { formatCompact, formatIndianNumber } from '../utils/format';
import InfoTip from './InfoTip';

const CURRENT_YEAR = new Date().getFullYear();

const PRESETS = [
  { label: 'Wedding',       emoji: '💍', year: 5,  amount: 3000000 },
  { label: "Child's Edu",   emoji: '🎓', year: 10, amount: 5000000 },
  { label: 'Medical Fund',  emoji: '🏥', year: 3,  amount: 2000000 },
  { label: 'Gamble',         emoji: '🎰', year: 3,  amount: 500000  },
  { label: 'Car',           emoji: '🚗', year: 2,  amount: 1500000 },
  { label: 'Home Down Pay', emoji: '🏠', year: 7,  amount: 2500000 },
  { label: 'World Trip',    emoji: '✈️', year: 4,  amount: 1000000 },
  { label: 'Alimony',       emoji: '⚖️', year: 5,  amount: 2000000 },
  { label: 'Funeral Cost',  emoji: '🪦', year: 10, amount: 500000  },
];

const BigExpensePlanner = memo(function BigExpensePlanner({
  expenses,
  onAdd,
  onUpdate,
  onRemove,
}) {
  const totalAmount = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-3">
        <h2 className="flex-1 min-w-0 section-title mb-0 flex items-center gap-2">
          <span className="text-yellow-400">🎯</span> Big Expenses Planner
          <InfoTip text="Plan for large one-time future costs: home down payment, wedding, car, child's education, etc. Each expense is deducted from your net worth in the year it happens, so it pushes your financial freedom date later." />
          {expenses.length > 0 && (
            <span className="ml-1 text-xs font-normal bg-yellow-900/50 text-yellow-300 border border-yellow-700 rounded-full px-2 py-0.5">
              {expenses.length}
            </span>
          )}
        </h2>
        <button onClick={onAdd} className="btn-primary text-xs shrink-0">
          + Add Expense
        </button>
      </div>

      {/* Quick-add presets */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => onAdd(p)}
            title={`Add ${p.label} — ₹${(p.amount / 1e5).toFixed(0)}L at year ${p.year}`}
            className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-yellow-600 text-slate-300 hover:text-yellow-300 rounded-lg px-2 py-1 transition-colors"
          >
            {p.emoji} {p.label}
          </button>
        ))}
      </div>

      {expenses.length === 0 ? (
        <p className="text-slate-500 text-sm text-center py-3 border border-dashed border-slate-700 rounded-lg">
          No big expenses yet. Click <strong className="text-slate-400">+ Add Expense</strong> or pick a preset above.
        </p>
      ) : (
        <div className="space-y-2">
          {expenses.map((exp) => (
            <BigExpenseRow
              key={exp.id}
              expense={exp}
              onUpdate={onUpdate}
              onRemove={onRemove}
            />
          ))}

          {/* Summary footer */}
          <div className="flex items-center justify-between text-xs border-t border-slate-700 pt-2 mt-1">
            <span className="text-slate-500">
              {expenses.length} expense{expenses.length !== 1 ? 's' : ''} · click <strong className="text-slate-400">+ Add Expense</strong> for more
            </span>
            <span className="text-yellow-300 font-semibold">
              Total: {formatCompact(totalAmount)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
});

export default BigExpensePlanner;

/**
 * BigExpenseRow uses local string state for numeric fields so the user can
 * freely clear and retype digits without the field snapping back to 0.
 * We flush the parsed numeric value up to the parent:
 *   - on every change when the string is a valid positive number
 *   - on blur (to normalise empty/invalid strings to 0)
 */
const BigExpenseRow = memo(function BigExpenseRow({ expense, onUpdate, onRemove }) {
  const [localAmount, setLocalAmount] = useState(() => formatIndianNumber(expense.amount));
  const [localYear,   setLocalYear]   = useState(String(CURRENT_YEAR + expense.year));

  // Sync local state if the row is swapped out (e.g. expense removed then re-added)
  useEffect(() => {
    setLocalAmount(formatIndianNumber(expense.amount));
  }, [expense.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLocalYear(String(CURRENT_YEAR + expense.year));
  }, [expense.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── amount ────────────────────────────────────────────────────────────
  const handleAmountFocus = useCallback(() => {
    setLocalAmount((prev) => prev.replace(/,/g, ''));
  }, []);

  const handleAmountChange = useCallback((e) => {
    // Keep only digits, format in real-time with Indian commas
    const digits = e.target.value.replace(/[^0-9]/g, '');
    const formatted = digits === '' ? '' : Number(digits).toLocaleString('en-IN');
    setLocalAmount(formatted);
    if (digits !== '') onUpdate(expense.id, 'amount', Number(digits));
  }, [expense.id, onUpdate]);

  const handleAmountBlur = useCallback(() => {
    const digits = localAmount.replace(/[^0-9]/g, '');
    const val = digits === '' ? 0 : Number(digits);
    setLocalAmount(formatIndianNumber(val));
    onUpdate(expense.id, 'amount', val);
  }, [expense.id, localAmount, onUpdate]);

  // ── year ──────────────────────────────────────────────────────────────
  const handleYearChange = useCallback((e) => {
    const raw = e.target.value;
    setLocalYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(expense.id, 'year', num - CURRENT_YEAR);
    }
  }, [expense.id, onUpdate]);

  const handleYearBlur = useCallback(() => {
    const num = parseInt(localYear, 10);
    const offset = isNaN(num) || localYear.trim() === '' ? 1 : Math.min(50, Math.max(0, num - CURRENT_YEAR));
    setLocalYear(String(CURRENT_YEAR + offset));
    onUpdate(expense.id, 'year', offset);
  }, [expense.id, localYear, onUpdate]);

  return (
    <div className="flex gap-2 items-center bg-slate-800 rounded-lg p-3 border border-slate-700">
      <input
        type="text"
        className="input-field flex-1 bg-slate-700"
        placeholder="Label (e.g. Child's Wedding)"
        value={expense.name}
        onChange={(e) => onUpdate(expense.id, 'name', e.target.value)}
      />
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-slate-400 text-xs">Year</span>
        <input
          type="text"
          inputMode="numeric"
          className="input-field w-20 bg-slate-700 text-center"
          value={localYear}
          onChange={handleYearChange}
          onBlur={handleYearBlur}
          placeholder={String(CURRENT_YEAR + 1)}
        />
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-slate-400 text-xs">₹</span>
        <input
          type="text"
          inputMode="numeric"
          className="input-field w-32 bg-slate-700"
          value={localAmount}
          onFocus={handleAmountFocus}
          onChange={handleAmountChange}
          onBlur={handleAmountBlur}
          placeholder="10,00,000"
        />
      </div>
      <span className="text-xs text-blue-300 shrink-0 w-16 text-right">
        {formatCompact(expense.amount)}
      </span>
      <button onClick={() => onRemove(expense.id)} className="btn-danger shrink-0">
        ✕
      </button>
    </div>
  );
});
