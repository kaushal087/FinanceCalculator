import React, { useState, useCallback, memo } from 'react';
import { formatIndianNumber } from '../utils/format';

const INFLATION_PRESETS = [4, 5, 6, 7, 8];
const RETURN_RATE_PRESETS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

const EXPENSE_RESET_PRESETS = [
  { label: 'Move to smaller city', emoji: '🏙️', year: 5  },
  { label: 'Own house / no rent',  emoji: '🏠', year: 7  },
  { label: 'Kids grow up',         emoji: '👶', year: 15 },
  { label: 'Semi-retirement',      emoji: '🌅', year: 10 },
  { label: 'Career break',         emoji: '⏸️', year: 8  },
];

// ─── Expense Reset Row ────────────────────────────────────────────────────
//
// Percentage reference: what the expense WOULD be at resetYear with inflation
// applied from the original base — "projected" monthly at that year.
//   projected = baseExpense * (1 + inflation/100) ^ resetYear
//
// So if base=1L, inf=6%, year=1 → projected=1,06,000.
// Entering 1,06,000 shows 0%; entering 90,000 shows −15.1%.
// Both ₹ and % fields are editable and stay in sync.
const ExpenseResetRow = memo(function ExpenseResetRow({
  reset, onUpdate, onRemove, baseExpense, inflation,
}) {
  const [focusedField, setFocusedField] = useState(null); // 'amt' | 'pct' | null
  const [rawAmt, setRawAmt] = useState('');
  const [rawPct, setRawPct] = useState('');

  // Inflation-adjusted projected monthly expense at this reset year
  const projected = baseExpense > 0 && Number(reset.year) > 0
    ? baseExpense * Math.pow(1 + (Number(inflation) || 0) / 100, Number(reset.year))
    : baseExpense;

  // Derived percentage: relative to what inflation would have produced
  const derivedPct = projected > 0
    ? ((Number(reset.monthly_expense) / projected) - 1) * 100
    : 0;

  // ── Amount field ──────────────────────────────────────────────────────
  const handleAmtFocus = () => {
    setRawAmt(String(reset.monthly_expense ?? '').replace(/,/g, ''));
    setFocusedField('amt');
  };
  const handleAmtChange = (val) => {
    const digits = val.replace(/[^0-9]/g, '');
    setRawAmt(digits === '' ? '' : Number(digits).toLocaleString('en-IN'));
    if (digits !== '') onUpdate(reset.id, 'monthly_expense', Number(digits));
  };
  const handleAmtBlur = () => {
    const digits = rawAmt.replace(/[^0-9]/g, '');
    onUpdate(reset.id, 'monthly_expense', digits === '' ? 0 : Number(digits));
    setRawAmt('');
    setFocusedField(null);
  };

  // ── Percentage field ──────────────────────────────────────────────────
  const handlePctFocus = () => {
    setRawPct(derivedPct.toFixed(1));
    setFocusedField('pct');
  };
  const handlePctChange = (val) => {
    // Allow digits, leading minus, decimal point
    const cleaned = val.replace(/[^0-9.\-]/g, '');
    setRawPct(cleaned);
    const n = parseFloat(cleaned);
    if (!isNaN(n) && projected > 0) {
      const newAmt = Math.round(projected * (1 + n / 100));
      if (newAmt > 0) onUpdate(reset.id, 'monthly_expense', newAmt);
    }
  };
  const handlePctBlur = () => {
    const n = parseFloat(rawPct);
    if (!isNaN(n) && projected > 0) {
      onUpdate(reset.id, 'monthly_expense', Math.max(1, Math.round(projected * (1 + n / 100))));
    }
    setRawPct('');
    setFocusedField(null);
  };

  const displayAmt = focusedField === 'amt'
    ? rawAmt
    : formatIndianNumber(reset.monthly_expense);

  const displayPct = focusedField === 'pct'
    ? rawPct
    : (derivedPct >= 0 ? '+' : '') + derivedPct.toFixed(1) + '%';

  const pctColor = derivedPct < -0.05
    ? 'text-green-400'
    : derivedPct > 0.05
      ? 'text-red-400'
      : 'text-slate-400';

  return (
    <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700 hover:border-purple-700/50 rounded-lg px-3 py-2 transition-colors">
      {/* Year */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-slate-500 text-xs">Yr</span>
        <input
          type="number"
          min={1} max={60}
          className="w-12 bg-slate-700 border border-slate-600 rounded px-1.5 py-0.5 text-xs text-center text-slate-100 focus:outline-none focus:border-purple-500"
          value={reset.year}
          onChange={(e) => onUpdate(reset.id, 'year', Number(e.target.value))}
        />
      </div>

      {/* Arrow */}
      <span className="text-slate-600 text-xs">→</span>

      {/* ₹ Amount — editable */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-slate-500 text-xs">₹</span>
        <input
          type="text"
          inputMode="numeric"
          className="w-24 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-100 focus:outline-none focus:border-purple-500"
          value={displayAmt}
          onChange={(e) => handleAmtChange(e.target.value)}
          onFocus={handleAmtFocus}
          onBlur={handleAmtBlur}
        />
      </div>

      {/* Divider */}
      <span className="text-slate-700 text-xs">|</span>

      {/* % change — editable, relative to inflation-projected expense */}
      <input
        type="text"
        inputMode="decimal"
        title={`% vs inflation-projected ₹${Math.round(projected).toLocaleString('en-IN')}/mo at yr ${reset.year}`}
        className={`w-16 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-center font-semibold focus:outline-none focus:border-purple-500 ${pctColor}`}
        value={displayPct}
        onChange={(e) => handlePctChange(e.target.value)}
        onFocus={handlePctFocus}
        onBlur={handlePctBlur}
      />

      {/* Label */}
      <input
        type="text"
        placeholder="Label (optional)"
        className="flex-1 min-w-0 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-purple-500"
        value={reset.label ?? ''}
        onChange={(e) => onUpdate(reset.id, 'label', e.target.value)}
      />

      {/* Remove */}
      <button
        onClick={() => onRemove(reset.id)}
        className="shrink-0 text-slate-600 hover:text-red-400 text-base leading-none transition-colors"
        title="Remove"
      >×</button>
    </div>
  );
});

export default function InputPanel({
  inputs,
  updateInput,
  expenseResets,
  onAddExpenseReset,
  onUpdateExpenseReset,
  onRemoveExpenseReset,
}) {
  const [showResets, setShowResets] = useState(false);
  // raw holds the in-progress string while the user is typing in a field.
  // Cleared on blur so the display reverts to formatted.
  const [raw, setRaw] = useState({});

  // ── Percentage / small-number fields ──────────────────────────────────
  const numChange = useCallback((key, strVal) => {
    setRaw((prev) => ({ ...prev, [key]: strVal }));
    const n = parseFloat(strVal);
    if (!isNaN(n)) updateInput(key, n);
  }, [updateInput]);

  const numBlur = useCallback((key) => {
    setRaw((prev) => { const next = { ...prev }; delete next[key]; return next; });
    if (raw[key] === '' || raw[key] === '-') updateInput(key, 0);
  }, [raw, updateInput]);

  const numVal = (key) => (key in raw ? raw[key] : inputs[key]);

  // ── Rupee amount fields — Indian comma formatting ──────────────────────
  // While focused: show plain digits for easy editing.
  // After blur:    show Indian comma-formatted number (e.g. 1,00,000).
  const amtFocus = useCallback((key) => {
    // Strip commas so user edits plain digits
    setRaw((prev) => ({ ...prev, [key]: String(inputs[key] ?? '').replace(/,/g, '') }));
  }, [inputs]);

  const amtChange = useCallback((key, strVal) => {
    // Keep only digits; format with Indian commas in real-time
    const digits = strVal.replace(/[^0-9]/g, '');
    const formatted = digits === '' ? '' : Number(digits).toLocaleString('en-IN');
    setRaw((prev) => ({ ...prev, [key]: formatted }));
    if (digits !== '') updateInput(key, Number(digits));
  }, [updateInput]);

  const amtBlur = useCallback((key) => {
    const digits = (raw[key] ?? '').replace(/[^0-9]/g, '');
    const val = digits === '' ? 0 : Number(digits);
    updateInput(key, val);
    setRaw((prev) => { const next = { ...prev }; delete next[key]; return next; });
  }, [raw, updateInput]);

  // Always shows Indian-comma-formatted number (formatted live while typing too)
  const amtVal = (key) => (key in raw ? raw[key] : formatIndianNumber(inputs[key]));

  return (
    <div className="card space-y-5">
      <h2 className="section-title flex items-center gap-2">
        <span className="text-blue-400">⚙</span> Your Financial Profile
      </h2>

      {/* Current Net Worth */}
      <div>
        <label className="label">Current Net Worth</label>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="text"
            inputMode="numeric"
            className="input-field"
            value={amtVal('current_networth')}
            onChange={(e) => amtChange('current_networth', e.target.value)}
            onFocus={() => amtFocus('current_networth')}
            onBlur={() => amtBlur('current_networth')}
            placeholder="0"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">Total savings, investments &amp; assets today (negative if in debt)</p>
      </div>

      {/* Monthly Income */}
      <div>
        <label className="label">Monthly Income (Salary / Rent / Pension)</label>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="text"
            inputMode="numeric"
            className="input-field"
            value={amtVal('monthly_income')}
            onChange={(e) => amtChange('monthly_income', e.target.value)}
            onFocus={() => amtFocus('monthly_income')}
            onBlur={() => amtBlur('monthly_income')}
            placeholder="1,00,000"
          />
        </div>
      </div>

      {/* Monthly Expense */}
      <div>
        <label className="label">Monthly Expense</label>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="text"
            inputMode="numeric"
            className="input-field"
            value={amtVal('monthly_expense')}
            onChange={(e) => amtChange('monthly_expense', e.target.value)}
            onFocus={() => amtFocus('monthly_expense')}
            onBlur={() => amtBlur('monthly_expense')}
            placeholder="70,000"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">Default ₹70,000/month</p>

        {/* ── Expense Change Events (collapsible) ── */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowResets((p) => !p)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-purple-400 transition-colors"
          >
            <span className="text-[10px]">{showResets ? '▼' : '▶'}</span>
            <span>Lifestyle change events</span>
            {expenseResets.length > 0 ? (
              <span className="bg-purple-900/60 text-purple-300 border border-purple-700 rounded-full px-1.5 text-[10px] font-semibold">
                {expenseResets.length}
              </span>
            ) : (
              <span className="text-slate-600 text-[10px]">(optional)</span>
            )}
          </button>

          {showResets && (
            <div className="mt-2 pl-3 border-l-2 border-purple-800/50 space-y-2">
              <p className="text-xs text-slate-500 leading-relaxed">
                From a set year your monthly expense base resets to a new amount.
                Inflation continues compounding from that new base.
                {' '}<span className="text-slate-400">The % field shows change vs what inflation alone would produce at that year — so <strong>0% = no lifestyle change</strong>, only inflation.</span>
                {' '}Edit either the ₹ or % field; the other updates automatically.
              </p>

              {/* Quick presets */}
              <div className="flex flex-wrap gap-1">
                {EXPENSE_RESET_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => onAddExpenseReset(p)}
                    title={`${p.label} — from year ${p.year}`}
                    className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-purple-600 text-slate-400 hover:text-purple-300 rounded-lg px-2 py-1 transition-colors"
                  >
                    {p.emoji} {p.label}
                  </button>
                ))}
              </div>

              {/* Reset rows */}
              {expenseResets.length > 0 && (
                <div className="space-y-1.5">
                  {expenseResets
                    .slice()
                    .sort((a, b) => Number(a.year) - Number(b.year))
                    .map((er) => (
                      <ExpenseResetRow
                        key={er.id}
                        reset={er}
                        baseExpense={Number(inputs.monthly_expense)}
                        inflation={Number(inputs.inflation_rate)}
                        onUpdate={onUpdateExpenseReset}
                        onRemove={onRemoveExpenseReset}
                      />
                    ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onAddExpenseReset()}
                className="text-xs text-purple-400 hover:text-purple-300 border border-purple-800 hover:border-purple-600 rounded-lg px-3 py-1 transition-colors"
              >
                + Add change event
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Income Growth */}
      <div>
        <label className="label">Income Growth Rate</label>
        <div className="flex gap-2">
          <select
            className="select-field w-36 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100"
            value={inputs.income_growth_type}
            onChange={(e) => updateInput('income_growth_type', e.target.value)}
          >
            <option value="percentage">% per year</option>
            <option value="absolute">₹ per year</option>
          </select>
          <input
            type={inputs.income_growth_type === 'absolute' ? 'text' : 'number'}
            inputMode="numeric"
            className="input-field"
            value={inputs.income_growth_type === 'absolute' ? amtVal('income_growth_value') : numVal('income_growth_value')}
            onChange={(e) => inputs.income_growth_type === 'absolute'
              ? amtChange('income_growth_value', e.target.value)
              : numChange('income_growth_value', e.target.value)}
            onFocus={inputs.income_growth_type === 'absolute' ? () => amtFocus('income_growth_value') : undefined}
            onBlur={() => inputs.income_growth_type === 'absolute' ? amtBlur('income_growth_value') : numBlur('income_growth_value')}
            min={0}
            step={inputs.income_growth_type === 'percentage' ? 0.5 : undefined}
            placeholder={inputs.income_growth_type === 'percentage' ? '8' : '50,000'}
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">
          {inputs.income_growth_type === 'percentage'
            ? `Income grows ${inputs.income_growth_value}% annually (compounded)`
            : `Income increases ₹${(Number(inputs.income_growth_value) * 12).toLocaleString('en-IN')}/year absolutely`}
        </p>
      </div>

      {/* Inflation Rate */}
      <div>
        <label className="label">Inflation Rate</label>
        <div className="flex gap-2 items-center">
          <select
            className="select-field bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100"
            value={INFLATION_PRESETS.includes(Number(inputs.inflation_rate)) ? inputs.inflation_rate : 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') updateInput('inflation_rate', Number(e.target.value));
            }}
          >
            {INFLATION_PRESETS.map((v) => (
              <option key={v} value={v}>{v}%</option>
            ))}
            <option value="custom">Custom</option>
          </select>
          <input
            type="number"
            className="input-field w-24"
            value={numVal('inflation_rate')}
            onChange={(e) => numChange('inflation_rate', e.target.value)}
            onBlur={() => numBlur('inflation_rate')}
            min={0}
            max={30}
            step={0.5}
          />
          <span className="text-slate-400 text-sm">%</span>
        </div>
      </div>

      {/* Return Rate */}
      <div>
        <label className="label">Return Rate</label>
        <div className="flex gap-2 items-center">
          <select
            className="select-field bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100"
            value={RETURN_RATE_PRESETS.includes(Number(inputs.return_rate)) ? inputs.return_rate : 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') updateInput('return_rate', Number(e.target.value));
            }}
          >
            {RETURN_RATE_PRESETS.map((v) => (
              <option key={v} value={v}>{v}%</option>
            ))}
            <option value="custom">Custom</option>
          </select>
          <input
            type="number"
            className="input-field w-24"
            value={numVal('return_rate')}
            onChange={(e) => numChange('return_rate', e.target.value)}
            onBlur={() => numBlur('return_rate')}
            min={1}
            max={30}
            step={0.5}
          />
          <span className="text-slate-400 text-sm">%</span>
        </div>
        <p className="text-xs text-slate-500 mt-1">Expected annual portfolio return</p>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-700 pt-4">
        <p className="text-xs text-slate-500 uppercase tracking-wide mb-3 font-semibold">Life Horizon</p>

        {/* Years to live */}
        <div>
          <label className="label flex items-center justify-between">
            <span>Years You Will Live From Now</span>
            <span className="text-blue-400 font-bold text-xl">{inputs.income_stop_year}</span>
          </label>
          <input
            type="range"
            className="w-full accent-blue-500 mt-1"
            value={inputs.income_stop_year}
            onChange={(e) => updateInput('income_stop_year', Number(e.target.value))}
            min={5}
            max={60}
            step={1}
          />
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>5 yrs</span>
            <span className="text-center">Corpus is calculated so net worth → ₹0 exactly at this year</span>
            <span>60 yrs</span>
          </div>
        </div>
      </div>
    </div>
  );
}
