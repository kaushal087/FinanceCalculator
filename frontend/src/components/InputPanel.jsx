import React, { useState, useEffect, useCallback, memo } from 'react';
import { formatIndianNumber } from '../utils/format';
import { findDuplicateYears } from '../utils/calc';
import InfoTip from './InfoTip';

const CURRENT_YEAR = new Date().getFullYear();

// Presets at 0.5-step increments
const INFLATION_PRESETS = Array.from({ length: 13 }, (_, i) => +((4 + i * 0.5).toFixed(1))); // 4–10%
const RETURN_RATE_PRESETS = Array.from({ length: 19 }, (_, i) => +((6 + i * 0.5).toFixed(1))); // 6–15%
const SALARY_GROWTH_PRESETS = Array.from({ length: 21 }, (_, i) => +((3 + i * 0.5).toFixed(1))); // 3–13%

const EXPENSE_RESET_PRESETS = [
  { label: 'Move to smaller city', emoji: '🏙️', year: 5  },
  { label: 'Own house / no rent',  emoji: '🏠', year: 7  },
  { label: 'Kids grow up',         emoji: '👶', year: 15 },
  { label: 'Married',              emoji: '💍', year: 3  },
  { label: 'Career break',         emoji: '⏸️', year: 8  },
];

const EMI_PRESETS = [
  { label: 'Home Loan',   emoji: '🏠', amount: 50000, from_year: 0, to_year: 20 },
  { label: 'Car Loan',    emoji: '🚗', amount: 15000, from_year: 0, to_year: 5  },
  { label: 'Ed Loan',     emoji: '🎓', amount: 20000, from_year: 0, to_year: 8  },
  { label: 'Top-up Loan', emoji: '💰', amount: 10000, from_year: 0, to_year: 3  },
];

const INCOME_RESET_PRESETS = [
  { label: 'Job Change',    emoji: '💼', year: 3  },
  { label: 'Promotion',     emoji: '🚀', year: 4  },
  { label: 'Job Loss',      emoji: '📉', year: 5  },
  { label: 'Career Break',  emoji: '⏸️', year: 6  },
  { label: 'Freelance',     emoji: '🖥️', year: 7  },
  { label: 'Early Retire',  emoji: '🏖️', year: 10 },
];

// ─── Expense Reset Row ────────────────────────────────────────────────────
//
// Percentage reference: what the expense WOULD be at resetYear with inflation
// applied from the *previous reset* (or year-0 base if none).
//
// With multiple resets chained:
//   Reset yr 5: % vs (base × inf^5)
//   Reset yr 10: % vs (yr-5 expense × inf^5)   ← not base × inf^10
//
// Both ₹ and % fields are editable and stay in sync.
const ExpenseResetRow = memo(function ExpenseResetRow({
  reset, onUpdate, onRemove, baseExpense, inflation, allExpenseResets,
}) {
  const [focusedField, setFocusedField] = useState(null); // 'amt' | 'pct' | null
  const [rawAmt, setRawAmt] = useState('');
  const [rawPct, setRawPct] = useState('');
  const [localYear, setLocalYear] = useState(() => String(CURRENT_YEAR + reset.year));

  useEffect(() => {
    setLocalYear(String(CURRENT_YEAR + reset.year));
  }, [reset.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleYearChange = (e) => {
    const raw = e.target.value;
    setLocalYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(reset.id, 'year', Math.max(1, num - CURRENT_YEAR));
    }
  };

  const handleYearBlur = () => {
    const num = parseInt(localYear, 10);
    const offset = isNaN(num) || localYear.trim() === '' ? 1 : Math.min(60, Math.max(1, num - CURRENT_YEAR));
    setLocalYear(String(CURRENT_YEAR + offset));
    onUpdate(reset.id, 'year', offset);
  };

  // Find the previous reset (latest reset with year < this reset's year)
  const inf = Number(inflation) || 0;
  const thisYear = Number(reset.year);
  const priorResets = (allExpenseResets || []).filter(
    (r) => r.id !== reset.id && Number(r.year) > 0 && Number(r.year) < thisYear && Number(r.monthly_expense) > 0,
  );
  const prevReset = priorResets.length > 0
    ? priorResets.reduce((best, r) => Number(r.year) > Number(best.year) ? r : best)
    : null;

  const prevBase = prevReset ? Number(prevReset.monthly_expense) : baseExpense;
  const yearsToGrow = prevReset ? thisYear - Number(prevReset.year) : thisYear;

  // Projected = previous base grown by inflation for the gap years
  const projected = prevBase > 0 && thisYear > 0
    ? prevBase * Math.pow(1 + inf / 100, yearsToGrow)
    : prevBase;

  // Derived percentage: relative to what inflation would have produced from prior reset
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
      {/* Year — displayed as calendar year */}
      <div className="flex items-center gap-1 shrink-0">
        <input
          type="text"
          inputMode="numeric"
          className="w-16 bg-slate-700 border border-slate-600 rounded px-1.5 py-0.5 text-xs text-center text-slate-100 focus:outline-none focus:border-purple-500"
          value={localYear}
          onChange={handleYearChange}
          onBlur={handleYearBlur}
          placeholder={String(CURRENT_YEAR + 1)}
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

      {/* % change — editable, relative to previous-reset-projected expense */}
      <input
        type="text"
        inputMode="decimal"
        title={`% vs ${prevReset ? `${CURRENT_YEAR + Number(prevReset.year)} reset` : 'base'} inflation-projected ₹${Math.round(projected).toLocaleString('en-IN')}/mo at ${CURRENT_YEAR + reset.year}`}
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

// ─── EMI Row ─────────────────────────────────────────────────────────────
const EmiRow = memo(function EmiRow({ emi, onUpdate, onRemove }) {
  const [localAmt,      setLocalAmt]      = useState(() => formatIndianNumber(emi.amount));
  const [localFromYear, setLocalFromYear] = useState(() => String(CURRENT_YEAR + emi.from_year));
  const [localToYear,   setLocalToYear]   = useState(() => String(CURRENT_YEAR + emi.to_year));

  useEffect(() => {
    setLocalAmt(formatIndianNumber(emi.amount));
  }, [emi.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLocalFromYear(String(CURRENT_YEAR + emi.from_year));
  }, [emi.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLocalToYear(String(CURRENT_YEAR + emi.to_year));
  }, [emi.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFromYearChange = (e) => {
    const raw = e.target.value;
    setLocalFromYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(emi.id, 'from_year', num - CURRENT_YEAR);
    }
  };

  const handleFromYearBlur = () => {
    const num = parseInt(localFromYear, 10);
    const offset = isNaN(num) || localFromYear.trim() === '' ? 0 : Math.min(50, Math.max(0, num - CURRENT_YEAR));
    setLocalFromYear(String(CURRENT_YEAR + offset));
    onUpdate(emi.id, 'from_year', offset);
  };

  const handleToYearChange = (e) => {
    const raw = e.target.value;
    setLocalToYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(emi.id, 'to_year', num - CURRENT_YEAR);
    }
  };

  const handleToYearBlur = () => {
    const num = parseInt(localToYear, 10);
    const offset = isNaN(num) || localToYear.trim() === '' ? 1 : Math.min(50, Math.max(0, num - CURRENT_YEAR));
    setLocalToYear(String(CURRENT_YEAR + offset));
    onUpdate(emi.id, 'to_year', offset);
  };

  const handleAmtChange = (v) => {
    const digits = v.replace(/[^0-9]/g, '');
    setLocalAmt(digits === '' ? '' : Number(digits).toLocaleString('en-IN'));
    if (digits !== '') onUpdate(emi.id, 'amount', Number(digits));
  };

  const handleAmtBlur = () => {
    const digits = localAmt.replace(/[^0-9]/g, '');
    const val = digits === '' ? 0 : Number(digits);
    onUpdate(emi.id, 'amount', val);
    setLocalAmt(formatIndianNumber(val));
  };

  return (
    <div className="flex items-center gap-1.5 bg-slate-800/50 border border-slate-700 rounded-lg px-2 py-1.5 flex-wrap">
      <span className="text-orange-400 text-sm shrink-0">🏦</span>
      {/* Label */}
      <input
        type="text"
        placeholder="Label"
        className="flex-1 min-w-[80px] bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-orange-500"
        value={emi.label ?? ''}
        onChange={(e) => onUpdate(emi.id, 'label', e.target.value)}
      />
      {/* Amount */}
      <span className="text-slate-500 text-xs shrink-0">₹/mo</span>
      <input
        type="text"
        inputMode="numeric"
        className="w-24 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-right text-slate-100 focus:outline-none focus:border-orange-500"
        value={localAmt}
        onChange={(e) => handleAmtChange(e.target.value)}
        onBlur={handleAmtBlur}
        placeholder="50,000"
      />
      {/* Year range */}
      <span className="text-slate-500 text-[10px] shrink-0 font-medium">Yr</span>
      <input
        type="text"
        inputMode="numeric"
        title="Year loan starts"
        className="w-16 bg-slate-700 border border-slate-600 rounded px-1 py-0.5 text-xs text-center text-slate-100 focus:outline-none focus:border-orange-500"
        value={localFromYear}
        onChange={handleFromYearChange}
        onBlur={handleFromYearBlur}
        placeholder={String(CURRENT_YEAR)}
      />
      <span className="text-slate-600 text-xs shrink-0">–</span>
      <input
        type="text"
        inputMode="numeric"
        title="Year loan ends (inclusive)"
        className="w-16 bg-slate-700 border border-slate-600 rounded px-1 py-0.5 text-xs text-center text-slate-100 focus:outline-none focus:border-orange-500"
        value={localToYear}
        onChange={handleToYearChange}
        onBlur={handleToYearBlur}
        placeholder={String(CURRENT_YEAR + 1)}
      />
      <button
        onClick={() => onRemove(emi.id)}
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
  incomeResets,
  onAddIncomeReset,
  onUpdateIncomeReset,
  onRemoveIncomeReset,
  emis = [],
  onAddEmi,
  onUpdateEmi,
  onRemoveEmi,
  salaryGrowthResets = [],
  onAddSalaryGrowthReset,
  onUpdateSalaryGrowthReset,
  onRemoveSalaryGrowthReset,
  returnRateResets = [],
  onAddReturnRateReset,
  onUpdateReturnRateReset,
  onRemoveReturnRateReset,
  inflationRateResets = [],
  onAddInflationRateReset,
  onUpdateInflationRateReset,
  onRemoveInflationRateReset,
}) {
  const [showResets,       setShowResets]       = useState(() => (expenseResets ?? []).length > 0);
  const [showIncomeResets, setShowIncomeResets] = useState(() => (incomeResets ?? []).length > 0);
  const [showGrowthResets, setShowGrowthResets] = useState(() => salaryGrowthResets.length > 0);
  const [showReturnResets, setShowReturnResets] = useState(() => returnRateResets.length > 0);
  const [showInflationResets, setShowInflationResets] = useState(() => inflationRateResets.length > 0);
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

  const incomeDupYears  = findDuplicateYears(incomeResets ?? []);
  const expenseDupYears = findDuplicateYears(expenseResets ?? []);

  return (
    <div className="card space-y-5">
      <h2 className="section-title flex items-center gap-2">
        <span className="text-blue-400">⚙</span> Your Financial Profile
        <InfoTip wide text="This is your financial snapshot. Fill in your current numbers and the calculator will project when you'll reach financial freedom — the point where your investments can pay for your lifestyle forever, without needing a salary." />
      </h2>

      {/* Current Net Worth */}
      <div>
        <label className="label">Current Net Worth
          <InfoTip text="Add up everything you own: savings, FDs, mutual funds, stocks, EPF, PPF, gold, property value. Subtract what you owe: home loan balance, car loan, credit card debt. The result can be negative if debts exceed assets." />
        </label>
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
        <label className="label">Monthly Income (Salary / Rent / Pension)
          <InfoTip text="Your total monthly take-home: salary after tax + freelance + rental income + pension. Include every source that regularly hits your account. Don't include one-off windfalls — add those in Big Income Events below." />
        </label>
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
        {/* ── Income Change Events (collapsible) ── */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowIncomeResets((p) => !p)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-teal-400 transition-colors"
          >
            <span className="text-[10px]">{showIncomeResets ? '▼' : '▶'}</span>
            <span>Income change events</span>
            {(incomeResets ?? []).length > 0 ? (
              <span className="bg-teal-900/60 text-teal-300 border border-teal-700 rounded-full px-1.5 text-[10px] font-semibold">
                {(incomeResets ?? []).length}
              </span>
            ) : (
              <span className="text-slate-600 text-[10px]">(optional)</span>
            )}
          </button>

          {showIncomeResets && (
            <div className="mt-2 pl-3 border-l-2 border-teal-800/50 space-y-2">
              <p className="text-xs text-slate-500 leading-relaxed">
                From a set year your monthly income base resets — due to a job change, promotion,
                job loss, or other life event. Growth continues from the new base after that year.
                {' '}<span className="text-slate-400">Each year can have at most one income change.</span>
              </p>

              {/* Duplicate-year warning */}
              {incomeDupYears.size > 0 && (
                <div className="flex items-center gap-2 bg-red-900/30 border border-red-700 rounded-lg px-3 py-2 text-xs text-red-300">
                  ⚠ Year{incomeDupYears.size > 1 ? 's' : ''}{' '}
                  {[...incomeDupYears].sort((a, b) => a - b).join(', ')}{' '}
                  {incomeDupYears.size > 1 ? 'each have' : 'has'} more than one income change — only the entry with the largest month value will be used. Remove duplicates to fix.
                </div>
              )}

              {/* Quick presets */}
              <div className="flex flex-wrap gap-1">
                {INCOME_RESET_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => onAddIncomeReset(p)}
                    title={`${p.label} — from year ${p.year}`}
                    className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-teal-600 text-slate-400 hover:text-teal-300 rounded-lg px-2 py-1 transition-colors"
                  >
                    {p.emoji} {p.label}
                  </button>
                ))}
              </div>

              {/* Income reset rows */}
              {(incomeResets ?? []).length > 0 && (
                <div className="space-y-1.5">
                  {(incomeResets ?? [])
                    .slice()
                    .sort((a, b) => Number(a.year) - Number(b.year))
                    .map((ir) => (
                      <IncomeResetRow
                        key={ir.id}
                        reset={ir}
                        baseIncome={Number(inputs.monthly_income)}
                        incomeGrowthType={inputs.income_growth_type}
                        incomeGrowthValue={Number(inputs.income_growth_value)}
                        isDuplicateYear={incomeDupYears.has(Number(ir.year))}
                        allIncomeResets={incomeResets ?? []}
                        onUpdate={onUpdateIncomeReset}
                        onRemove={onRemoveIncomeReset}
                      />
                    ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onAddIncomeReset()}
                className="text-xs text-teal-400 hover:text-teal-300 border border-teal-800 hover:border-teal-600 rounded-lg px-3 py-1 transition-colors"
              >
                + Add income change
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Expense */}
      <div>
        <label className="label">Monthly Expense
          <span className="ml-1.5 text-xs font-normal text-slate-500">(lifestyle — inflation applies)</span>
          <InfoTip text="What you spend monthly to live: rent, groceries, eating out, fuel, subscriptions, school fees, insurance. Don't include EMIs — add those separately below. This amount grows with inflation every year." />
        </label>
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

              {/* Duplicate-year warning for expense resets */}
              {expenseDupYears.size > 0 && (
                <div className="flex items-center gap-2 bg-red-900/30 border border-red-700 rounded-lg px-3 py-2 text-xs text-red-300">
                  ⚠ Year{expenseDupYears.size > 1 ? 's' : ''}{' '}
                  {[...expenseDupYears].sort((a, b) => a - b).join(', ')}{' '}
                  {expenseDupYears.size > 1 ? 'each have' : 'has'} more than one expense change — only the entry with the largest month value will be used. Remove duplicates to fix.
                </div>
              )}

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
                        allExpenseResets={expenseResets}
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

      {/* EMI Planner — Fixed, time-bound, no inflation */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="label mb-0">Monthly EMIs
            <span className="ml-1.5 text-xs font-normal text-slate-500">(fixed — no inflation)</span>
            <InfoTip text="Fixed loan repayments — home loan, car loan, education loan. Unlike living expenses, EMI amounts don't rise with inflation. Each EMI runs only during the year range you set, then disappears when the loan is paid off." />
          </label>
          <button
            type="button"
            onClick={() => onAddEmi()}
            className="text-xs text-orange-400 hover:text-orange-300 border border-orange-800 hover:border-orange-600 rounded-lg px-3 py-1 transition-colors"
          >
            + Add EMI
          </button>
        </div>
        {/* Quick-add presets */}
        <div className="flex flex-wrap gap-1.5 mb-2">
          {EMI_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => onAddEmi(p)}
              className="text-xs bg-slate-800 hover:bg-slate-700 border border-slate-600 hover:border-orange-600 text-slate-300 hover:text-orange-300 rounded-lg px-2 py-1 transition-colors"
            >
              {p.emoji} {p.label}
            </button>
          ))}
        </div>
        {emis.length === 0 ? (
          <p className="text-xs text-slate-600 border border-dashed border-slate-700 rounded-lg py-2 text-center">
            No EMIs added. Use a preset or <strong className="text-slate-500">+ Add EMI</strong>.
          </p>
        ) : (
          <div className="space-y-1.5">
            {emis.map((emi) => (
              <EmiRow key={emi.id} emi={emi} onUpdate={onUpdateEmi} onRemove={onRemoveEmi} />
            ))}
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Each EMI is active only during its year range and is
              <span className="text-amber-400 font-medium"> not inflated</span>.
            </p>
          </div>
        )}
      </div>

      {/* Income Growth */}
      <div>
        <label className="label">Yearly Salary / Income Growth Rate
          <InfoTip text="How much your income goes up each year. 8–10% is typical for a salaried professional in India. Choose % for a percentage raise (e.g. 8% = your income multiplies by 1.08 each year) or ₹ for a fixed annual raise amount." />
        </label>
        <div className="flex gap-2 flex-wrap">
          <select
            className="select-field w-36 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100"
            value={inputs.income_growth_type}
            onChange={(e) => updateInput('income_growth_type', e.target.value)}
          >
            <option value="percentage">% per year</option>
            <option value="absolute">₹ per year</option>
          </select>
          {inputs.income_growth_type === 'percentage' && (
            <select
              className="select-field bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100"
              value={SALARY_GROWTH_PRESETS.includes(Number(inputs.income_growth_value)) ? inputs.income_growth_value : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') updateInput('income_growth_value', Number(e.target.value));
              }}
            >
              {SALARY_GROWTH_PRESETS.map((v) => (
                <option key={v} value={v}>{v}%</option>
              ))}
              <option value="custom">Custom</option>
            </select>
          )}
          <input
            type={inputs.income_growth_type === 'absolute' ? 'text' : 'number'}
            inputMode="numeric"
            className="input-field w-24"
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
          {inputs.income_growth_type === 'percentage' && <span className="text-slate-400 text-sm self-center">%</span>}
        </div>
        <p className="text-xs text-slate-500 mt-1">
          {inputs.income_growth_type === 'percentage'
            ? `Income grows ${inputs.income_growth_value}% annually (compounded)`
            : `Income increases ₹${(Number(inputs.income_growth_value) * 12).toLocaleString('en-IN')}/year absolutely`}
        </p>

        {/* ── Salary Growth Change Events (collapsible) ── */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowGrowthResets((p) => !p)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-amber-400 transition-colors"
          >
            <span className="text-[10px]">{showGrowthResets ? '▼' : '▶'}</span>
            <span>Salary growth change events</span>
            {salaryGrowthResets.length > 0 ? (
              <span className="bg-amber-900/60 text-amber-300 border border-amber-700 rounded-full px-1.5 text-[10px] font-semibold">
                {salaryGrowthResets.length}
              </span>
            ) : (
              <span className="text-slate-600 text-[10px]">(optional)</span>
            )}
          </button>

          {showGrowthResets && (
            <div className="mt-2 pl-3 border-l-2 border-amber-800/50 space-y-2">
              <p className="text-xs text-slate-500 leading-relaxed">
                From a set year, your salary growth rate changes (e.g. slower growth as you become senior,
                or faster after switching industries).
              </p>

              {/* Growth reset rows */}
              {salaryGrowthResets.length > 0 && (
                <div className="space-y-1.5">
                  {salaryGrowthResets
                    .slice()
                    .sort((a, b) => Number(a.year) - Number(b.year))
                    .map((r) => (
                      <RateResetRow
                        key={r.id}
                        reset={r}
                        valueKey="growth_value"
                        valueLabel="Growth"
                        unit="%"
                        color="amber"
                        onUpdate={onUpdateSalaryGrowthReset}
                        onRemove={onRemoveSalaryGrowthReset}
                      />
                    ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onAddSalaryGrowthReset()}
                className="text-xs text-amber-400 hover:text-amber-300 border border-amber-800 hover:border-amber-600 rounded-lg px-3 py-1 transition-colors"
              >
                + Add growth change
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Return Rate */}
      <div>
        <label className="label">Investment Return Rate
          <InfoTip text="The annual return you expect from your investments. Equity mutual funds have historically returned 11–13% in India. Use 10–11% for a conservative estimate. This single number has the biggest impact on your freedom date — higher return = smaller corpus needed." />
        </label>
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

        {/* ── Return Rate Change Events (collapsible) ── */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowReturnResets((p) => !p)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-cyan-400 transition-colors"
          >
            <span className="text-[10px]">{showReturnResets ? '▼' : '▶'}</span>
            <span>Return rate change events</span>
            {returnRateResets.length > 0 ? (
              <span className="bg-cyan-900/60 text-cyan-300 border border-cyan-700 rounded-full px-1.5 text-[10px] font-semibold">
                {returnRateResets.length}
              </span>
            ) : (
              <span className="text-slate-600 text-[10px]">(optional)</span>
            )}
          </button>

          {showReturnResets && (
            <div className="mt-2 pl-3 border-l-2 border-cyan-800/50 space-y-2">
              <p className="text-xs text-slate-500 leading-relaxed">
                From a set year, your expected portfolio return changes (e.g. shifting to
                conservative investments as you age, or higher returns from a new strategy).
              </p>

              {/* Return rate reset rows */}
              {returnRateResets.length > 0 && (
                <div className="space-y-1.5">
                  {returnRateResets
                    .slice()
                    .sort((a, b) => Number(a.year) - Number(b.year))
                    .map((r) => (
                      <RateResetRow
                        key={r.id}
                        reset={r}
                        valueKey="return_rate"
                        valueLabel="Return"
                        unit="%"
                        color="cyan"
                        onUpdate={onUpdateReturnRateReset}
                        onRemove={onRemoveReturnRateReset}
                      />
                    ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onAddReturnRateReset()}
                className="text-xs text-cyan-400 hover:text-cyan-300 border border-cyan-800 hover:border-cyan-600 rounded-lg px-3 py-1 transition-colors"
              >
                + Add return rate change
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inflation Rate */}
      <div>
        <label className="label">Inflation Rate
          <InfoTip text="How fast the cost of living rises each year. If things cost ₹100 today at 6% inflation, they'll cost ₹106 next year and ₹179 in 10 years. India's long-term average is 5–6%. Higher inflation means you need a bigger corpus to stay financially free." />
        </label>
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

        {/* ── Inflation Rate Change Events (collapsible) ── */}
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowInflationResets((p) => !p)}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-400 transition-colors"
          >
            <span className="text-[10px]">{showInflationResets ? '▼' : '▶'}</span>
            <span>Inflation rate change events</span>
            {inflationRateResets.length > 0 ? (
              <span className="bg-rose-900/60 text-rose-300 border border-rose-700 rounded-full px-1.5 text-[10px] font-semibold">
                {inflationRateResets.length}
              </span>
            ) : (
              <span className="text-slate-600 text-[10px]">(optional)</span>
            )}
          </button>

          {showInflationResets && (
            <div className="mt-2 pl-3 border-l-2 border-rose-800/50 space-y-2">
              <p className="text-xs text-slate-500 leading-relaxed">
                From a set year, the inflation rate changes (e.g. expect lower inflation in
                the future, or plan for higher inflation during certain periods).
              </p>

              {/* Inflation rate reset rows */}
              {inflationRateResets.length > 0 && (
                <div className="space-y-1.5">
                  {inflationRateResets
                    .slice()
                    .sort((a, b) => Number(a.year) - Number(b.year))
                    .map((r) => (
                      <RateResetRow
                        key={r.id}
                        reset={r}
                        valueKey="inflation_rate"
                        valueLabel="Inflation"
                        unit="%"
                        color="rose"
                        onUpdate={onUpdateInflationRateReset}
                        onRemove={onRemoveInflationRateReset}
                      />
                    ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => onAddInflationRateReset()}
                className="text-xs text-rose-400 hover:text-rose-300 border border-rose-800 hover:border-rose-600 rounded-lg px-3 py-1 transition-colors"
              >
                + Add inflation change
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-slate-700 pt-4">
        <p className="text-xs text-slate-500 uppercase tracking-wide mb-3 font-semibold">Life Horizon</p>

        <div className="grid grid-cols-2 gap-3">
          {/* Current Age */}
          <div>
            <label className="label">Current Age
              <InfoTip text="Your current age. Used with life expectancy to calculate how many years your corpus needs to last." />
            </label>
            <input
              type="text"
              inputMode="numeric"
              className="input-field text-center"
              value={'current_age' in raw ? raw['current_age'] : inputs.current_age}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^0-9]/g, '');
                setRaw((prev) => ({ ...prev, current_age: digits }));
                if (digits !== '') {
                  const age = Math.max(1, Math.min(100, Number(digits)));
                  updateInput('current_age', age);
                  updateInput('income_stop_year', Math.max(1, Number(inputs.life_expectancy) - age));
                }
              }}
              onBlur={() => {
                const digits = String(raw['current_age'] ?? '').replace(/[^0-9]/g, '');
                const age = digits === '' ? inputs.current_age : Math.max(1, Math.min(100, Number(digits)));
                updateInput('current_age', age);
                updateInput('income_stop_year', Math.max(1, Number(inputs.life_expectancy) - age));
                setRaw((prev) => { const next = { ...prev }; delete next['current_age']; return next; });
              }}
              placeholder="30"
            />
          </div>

          {/* Life Expectancy */}
          <div>
            <label className="label">Life Expectancy
              <InfoTip text="The age you plan your finances until. The corpus is sized so your net worth reaches exactly ₹0 at this age. Planning for 80–90+ is wise — medical advances mean longer retirements." />
            </label>
            <input
              type="text"
              inputMode="numeric"
              className="input-field text-center"
              value={'life_expectancy' in raw ? raw['life_expectancy'] : inputs.life_expectancy}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^0-9]/g, '');
                setRaw((prev) => ({ ...prev, life_expectancy: digits }));
                if (digits !== '') {
                  const le = Math.max(Number(inputs.current_age) + 1, Math.min(120, Number(digits)));
                  updateInput('life_expectancy', le);
                  updateInput('income_stop_year', Math.max(1, le - Number(inputs.current_age)));
                }
              }}
              onBlur={() => {
                const digits = String(raw['life_expectancy'] ?? '').replace(/[^0-9]/g, '');
                const le = digits === '' ? inputs.life_expectancy : Math.max(Number(inputs.current_age) + 1, Math.min(120, Number(digits)));
                updateInput('life_expectancy', le);
                updateInput('income_stop_year', Math.max(1, le - Number(inputs.current_age)));
                setRaw((prev) => { const next = { ...prev }; delete next['life_expectancy']; return next; });
              }}
              placeholder="75"
            />
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Planning horizon: <span className="text-blue-400 font-semibold">{inputs.income_stop_year} years</span>
          {' '}(age {inputs.current_age} → {inputs.life_expectancy})
        </p>
      </div>
    </div>
  );
}

// ─── Income Reset Row ─────────────────────────────────────────────────────
//
// ─── Income Reset Row ───────────────────────────────────────────────────────
//
// Percentage reference: what income WOULD be at resetYear with growth applied
// from the *previous reset* (or year-0 base if none).
//
// With multiple resets chained:
//   Reset yr 5: % vs (base × growth^5)
//   Reset yr 10: % vs (yr-5 income × growth^5)   ← not base × growth^10
//
const IncomeResetRow = memo(function IncomeResetRow({
  reset, onUpdate, onRemove, baseIncome, incomeGrowthType, incomeGrowthValue, isDuplicateYear, allIncomeResets,
}) {
  const [focusedField, setFocusedField] = useState(null); // 'amt' | 'pct' | null
  const [rawAmt, setRawAmt] = useState('');
  const [rawPct, setRawPct] = useState('');
  const [localYear, setLocalYear] = useState(() => String(CURRENT_YEAR + reset.year));

  useEffect(() => {
    setLocalYear(String(CURRENT_YEAR + reset.year));
  }, [reset.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleYearChange = (e) => {
    const raw = e.target.value;
    setLocalYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(reset.id, 'year', Math.max(1, num - CURRENT_YEAR));
    }
  };

  const handleYearBlur = () => {
    const num = parseInt(localYear, 10);
    const offset = isNaN(num) || localYear.trim() === '' ? 1 : Math.min(60, Math.max(1, num - CURRENT_YEAR));
    setLocalYear(String(CURRENT_YEAR + offset));
    onUpdate(reset.id, 'year', offset);
  };

  // Find the previous reset (latest reset with year < this reset's year)
  const thisYear = Number(reset.year);
  const priorResets = (allIncomeResets || []).filter(
    (r) => r.id !== reset.id && Number(r.year) > 0 && Number(r.year) < thisYear && Number(r.monthly_income) >= 0,
  );
  const prevReset = priorResets.length > 0
    ? priorResets.reduce((best, r) => Number(r.year) > Number(best.year) ? r : best)
    : null;

  const prevBase = prevReset ? Number(prevReset.monthly_income) : baseIncome;
  const yearsToGrow = prevReset ? thisYear - Number(prevReset.year) : thisYear;
  const growthVal = Number(incomeGrowthValue) || 0;

  // Projected = previous base grown for the gap years
  const projected = prevBase > 0 && thisYear > 0
    ? (incomeGrowthType === 'percentage'
        ? prevBase * Math.pow(1 + growthVal / 100, yearsToGrow)
        : prevBase + growthVal * yearsToGrow)
    : prevBase;

  // Derived percentage: relative to what growth would have produced from prior reset
  const derivedPct = projected > 0
    ? ((Number(reset.monthly_income) / projected) - 1) * 100
    : 0;

  // ── Amount field ──────────────────────────────────────────────────────
  const handleAmtFocus = () => {
    setRawAmt(String(reset.monthly_income ?? '').replace(/,/g, ''));
    setFocusedField('amt');
  };
  const handleAmtChange = (val) => {
    const digits = val.replace(/[^0-9]/g, '');
    setRawAmt(digits === '' ? '' : Number(digits).toLocaleString('en-IN'));
    if (digits !== '') onUpdate(reset.id, 'monthly_income', Number(digits));
  };
  const handleAmtBlur = () => {
    const digits = rawAmt.replace(/[^0-9]/g, '');
    onUpdate(reset.id, 'monthly_income', digits === '' ? 0 : Number(digits));
    setRawAmt('');
    setFocusedField(null);
  };

  // ── Percentage field ──────────────────────────────────────────────────
  const handlePctFocus = () => {
    setRawPct(derivedPct.toFixed(1));
    setFocusedField('pct');
  };
  const handlePctChange = (val) => {
    const cleaned = val.replace(/[^0-9.\-]/g, '');
    setRawPct(cleaned);
    const n = parseFloat(cleaned);
    if (!isNaN(n) && projected > 0) {
      const newAmt = Math.round(projected * (1 + n / 100));
      if (newAmt >= 0) onUpdate(reset.id, 'monthly_income', newAmt);
    }
  };
  const handlePctBlur = () => {
    const n = parseFloat(rawPct);
    if (!isNaN(n) && projected > 0) {
      onUpdate(reset.id, 'monthly_income', Math.max(0, Math.round(projected * (1 + n / 100))));
    }
    setRawPct('');
    setFocusedField(null);
  };

  const displayAmt = focusedField === 'amt'
    ? rawAmt
    : formatIndianNumber(reset.monthly_income);

  const displayPct = focusedField === 'pct'
    ? rawPct
    : (derivedPct >= 0 ? '+' : '') + derivedPct.toFixed(1) + '%';

  const pctColor = derivedPct < -0.05
    ? 'text-red-400'
    : derivedPct > 0.05
      ? 'text-green-400'
      : 'text-slate-400';

  return (
    <div className={`flex items-center gap-2 rounded-lg px-3 py-2 transition-colors border ${isDuplicateYear ? 'bg-red-900/20 border-red-700 hover:border-red-500' : 'bg-slate-800/60 border-slate-700 hover:border-teal-700/50'}`}>
      {/* Year — displayed as calendar year */}
      <div className="flex items-center gap-1 shrink-0">
        <input
          type="text"
          inputMode="numeric"
          className={`w-16 bg-slate-700 border rounded px-1.5 py-0.5 text-xs text-center text-slate-100 focus:outline-none ${
            isDuplicateYear ? 'border-red-600 focus:border-red-400' : 'border-slate-600 focus:border-teal-500'
          }`}
          value={localYear}
          onChange={handleYearChange}
          onBlur={handleYearBlur}
          placeholder={String(CURRENT_YEAR + 1)}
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
          className="w-24 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-100 focus:outline-none focus:border-teal-500"
          value={displayAmt}
          onChange={(e) => handleAmtChange(e.target.value)}
          onFocus={handleAmtFocus}
          onBlur={handleAmtBlur}
        />
      </div>

      {/* Divider */}
      <span className="text-slate-700 text-xs">|</span>

      {/* % change vs previous-reset-projected income */}
      <input
        type="text"
        inputMode="decimal"
        title={`% vs ${prevReset ? `${CURRENT_YEAR + Number(prevReset.year)} reset` : 'base'} growth-projected ₹${Math.round(projected).toLocaleString('en-IN')}/mo at ${CURRENT_YEAR + reset.year}`}
        className={`w-16 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-center font-semibold focus:outline-none focus:border-teal-500 ${pctColor}`}
        value={displayPct}
        onChange={(e) => handlePctChange(e.target.value)}
        onFocus={handlePctFocus}
        onBlur={handlePctBlur}
      />

      {/* Label */}
      <input
        type="text"
        placeholder="Label (e.g. Job Loss)"
        className="flex-1 min-w-0 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-teal-500"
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

// ─── Rate Reset Row (generic for salary growth / return rate / inflation) ──
const RateResetRow = memo(function RateResetRow({
  reset, valueKey, valueLabel, unit, color, onUpdate, onRemove,
}) {
  const [localYear, setLocalYear] = useState(() => String(CURRENT_YEAR + reset.year));
  const [localVal, setLocalVal] = useState(() => String(reset[valueKey] ?? ''));

  useEffect(() => {
    setLocalYear(String(CURRENT_YEAR + reset.year));
  }, [reset.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setLocalVal(String(reset[valueKey] ?? ''));
  }, [reset.id, reset[valueKey]]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleYearChange = (e) => {
    const raw = e.target.value;
    setLocalYear(raw);
    const num = parseInt(raw, 10);
    if (raw !== '' && !isNaN(num) && num >= CURRENT_YEAR) {
      onUpdate(reset.id, 'year', Math.max(1, num - CURRENT_YEAR));
    }
  };

  const handleYearBlur = () => {
    const num = parseInt(localYear, 10);
    const offset = isNaN(num) || localYear.trim() === '' ? 1 : Math.min(60, Math.max(1, num - CURRENT_YEAR));
    setLocalYear(String(CURRENT_YEAR + offset));
    onUpdate(reset.id, 'year', offset);
  };

  const handleValChange = (e) => {
    const raw = e.target.value;
    setLocalVal(raw);
    const n = parseFloat(raw);
    if (!isNaN(n)) onUpdate(reset.id, valueKey, n);
  };

  const handleValBlur = () => {
    const n = parseFloat(localVal);
    const val = isNaN(n) ? 0 : n;
    setLocalVal(String(val));
    onUpdate(reset.id, valueKey, val);
  };

  return (
    <div className={`flex items-center gap-2 bg-slate-800/60 border border-slate-700 hover:border-${color}-700/50 rounded-lg px-3 py-2 transition-colors`}>
      {/* Year */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-slate-500 text-xs">Year</span>
        <input
          type="text"
          inputMode="numeric"
          className={`w-16 bg-slate-700 border border-slate-600 rounded px-1.5 py-0.5 text-xs text-center text-slate-100 focus:outline-none focus:border-${color}-500`}
          value={localYear}
          onChange={handleYearChange}
          onBlur={handleYearBlur}
          placeholder={String(CURRENT_YEAR + 1)}
        />
      </div>

      {/* Arrow */}
      <span className="text-slate-600 text-xs">→</span>

      {/* Value */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-slate-500 text-xs">{valueLabel}</span>
        <input
          type="number"
          step={0.5}
          min={0}
          max={50}
          className={`w-20 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-100 text-center focus:outline-none focus:border-${color}-500`}
          value={localVal}
          onChange={handleValChange}
          onBlur={handleValBlur}
        />
        <span className="text-slate-400 text-xs">{unit}</span>
      </div>

      {/* Label */}
      <input
        type="text"
        placeholder="Label (optional)"
        className={`flex-1 min-w-0 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-${color}-500`}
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
