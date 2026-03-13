import React, { useState, useEffect, useCallback, memo } from 'react';
import { formatCompact, formatIndianNumber } from '../utils/format';
import InfoTip from './InfoTip';

const CURRENT_YEAR = new Date().getFullYear();

const PRESETS = [
  { label: 'Side Business',        emoji: '💼', year: 3,  amount: 1000000  },
  { label: 'Inheritance',          emoji: '🏛️', year: 5,  amount: 5000000  },
  { label: 'Property Sale',        emoji: '🏠', year: 8,  amount: 10000000 },
  { label: 'Gamble',               emoji: '🎰', year: 3,  amount: 500000   },
  { label: 'Retirement PF',        emoji: '🎯', year: 10, amount: 3000000  },
  { label: 'Alimony',              emoji: '⚖️', year: 5,  amount: 1200000  },
  { label: 'Term Insurance Claim', emoji: '🛡️', year: 5,  amount: 10000000 },
];

const BigIncomePlanner = memo(function BigIncomePlanner({
  incomes,
  onAdd,
  onUpdate,
  onRemove,
}) {
  const totalAmount = incomes.reduce((s, i) => s + Number(i.amount || 0), 0);

  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-3">
        <h2 className="flex-1 min-w-0 section-title mb-0 flex items-center gap-2">
          <span className="text-green-400">💸</span> Big Income Planner
          <InfoTip text="Plan for large one-time future windfalls: inheritance, property sale, business exit, retirement corpus payout. Each windfall is added to your net worth in that year, bringing your financial freedom date closer." />
          {incomes.length > 0 && (
            <span className="ml-1 text-xs font-normal bg-green-900/50 text-green-300 border border-green-700 rounded-full px-2 py-0.5">
              {incomes.length}
            </span>
          )}
        </h2>
        <button onClick={onAdd} className="btn-primary text-xs shrink-0">
          + Add Income
        </button>
      </div>

      {/* Quick-add presets */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => onAdd(p)}
            title={`Add ${p.label} — ₹${(p.amount / 1e5).toFixed(0)}L at year ${p.year}`}
            className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-green-600 text-slate-300 hover:text-green-300 rounded-lg px-2 py-1 transition-colors"
          >
            {p.emoji} {p.label}
          </button>
        ))}
      </div>

      {incomes.length === 0 ? (
        <p className="text-slate-500 text-sm text-center py-3 border border-dashed border-slate-700 rounded-lg">
          No big incomes yet. Click <strong className="text-slate-400">+ Add Income</strong> or pick a preset above.
        </p>
      ) : (
        <div className="space-y-2">
          {incomes.map((inc) => (
            <BigIncomeRow
              key={inc.id}
              income={inc}
              onUpdate={onUpdate}
              onRemove={onRemove}
            />
          ))}

          {/* Summary footer */}
          <div className="flex items-center justify-between text-xs border-t border-slate-700 pt-2 mt-1">
            <span className="text-slate-500">
              {incomes.length} income event{incomes.length !== 1 ? 's' : ''} · click <strong className="text-slate-400">+ Add Income</strong> for more
            </span>
            <span className="text-green-300 font-semibold">
              Total: {formatCompact(totalAmount)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
});

export default BigIncomePlanner;

/**
 * BigIncomeRow uses local string state for numeric fields so the user can
 * freely clear and retype digits without the field snapping back to 0.
 */
const BigIncomeRow = memo(function BigIncomeRow({ income, onUpdate, onRemove }) {
  const [localAmount, setLocalAmount] = useState(() => formatIndianNumber(income.amount));
  const [localYear,   setLocalYear]   = useState(String(CURRENT_YEAR + income.year));

  useEffect(() => {
    setLocalAmount(formatIndianNumber(income.amount));
  }, [income.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLocalYear(String(CURRENT_YEAR + income.year));
  }, [income.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── amount ────────────────────────────────────────────────────────────
  const handleAmountFocus = useCallback(() => {
    setLocalAmount((prev) => prev.replace(/,/g, ''));
  }, []);

  const handleAmountChange = useCallback((e) => {
    // Keep only digits, format in real-time with Indian commas
    const digits = e.target.value.replace(/[^0-9]/g, '');
    const formatted = digits === '' ? '' : Number(digits).toLocaleString('en-IN');
    setLocalAmount(formatted);
    if (digits !== '') onUpdate(income.id, 'amount', Number(digits));
  }, [income.id, onUpdate]);

  const handleAmountBlur = useCallback(() => {
    const digits = localAmount.replace(/[^0-9]/g, '');
    const val = digits === '' ? 0 : Number(digits);
    setLocalAmount(formatIndianNumber(val));
    onUpdate(income.id, 'amount', val);
  }, [income.id, localAmount, onUpdate]);

  // ── year ──────────────────────────────────────────────────────────────
  const handleYearChange = useCallback((e) => {
    const raw = e.target.value;
    setLocalYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(income.id, 'year', num - CURRENT_YEAR);
    }
  }, [income.id, onUpdate]);

  const handleYearBlur = useCallback(() => {
    const num = parseInt(localYear, 10);
    const offset = isNaN(num) || localYear.trim() === '' ? 1 : Math.min(50, Math.max(0, num - CURRENT_YEAR));
    setLocalYear(String(CURRENT_YEAR + offset));
    onUpdate(income.id, 'year', offset);
  }, [income.id, localYear, onUpdate]);

  return (
    <div className="flex gap-2 items-center bg-slate-800 rounded-lg p-3 border border-slate-700">
      <input
        type="text"
        className="input-field flex-1 bg-slate-700"
        placeholder="Label (e.g. Property Sale)"
        value={income.name}
        onChange={(e) => onUpdate(income.id, 'name', e.target.value)}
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
      <span className="text-xs text-green-300 shrink-0 w-16 text-right">
        +{formatCompact(income.amount)}
      </span>
      <button onClick={() => onRemove(income.id)} className="btn-danger shrink-0">
        ✕
      </button>
    </div>
  );
});
