import React, { useState, useCallback } from 'react';
import { formatIndianNumber } from '../utils/format';

const INFLATION_PRESETS = [4, 5, 6, 7, 8];
const RETURN_RATE_PRESETS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

export default function InputPanel({ inputs, updateInput }) {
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
