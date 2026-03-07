import React, { useState, useCallback } from 'react';

const INFLATION_PRESETS = [4, 5, 6, 7, 8];
const RETURN_RATE_PRESETS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

export default function InputPanel({ inputs, updateInput }) {
  // Allow free-form typing without immediate Number() coercion.
  // raw holds the in-progress string; cleared on blur.
  const [raw, setRaw] = useState({});

  const numChange = useCallback((key, strVal) => {
    setRaw((prev) => ({ ...prev, [key]: strVal }));
    const n = parseFloat(strVal);
    if (!isNaN(n)) updateInput(key, n);
  }, [updateInput]);

  const numBlur = useCallback((key) => {
    setRaw((prev) => { const next = { ...prev }; delete next[key]; return next; });
    // If the field was cleared, reset to 0
    if (raw[key] === '' || raw[key] === '-') updateInput(key, 0);
  }, [raw, updateInput]);

  const numVal = (key) => (key in raw ? raw[key] : inputs[key]);

  return (
    <div className="card space-y-5">
      <h2 className="section-title flex items-center gap-2">
        <span className="text-blue-400">⚙</span> Your Financial Profile
      </h2>

      {/* Monthly Expense */}
      <div>
        <label className="label">Monthly Expense</label>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="number"
            className="input-field"
            value={numVal('monthly_expense')}
            onChange={(e) => numChange('monthly_expense', e.target.value)}
            onBlur={() => numBlur('monthly_expense')}
            min={0}
            step={5000}
            placeholder="1,00,000"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">Default ₹1,00,000/month</p>
      </div>

      {/* Monthly Income */}
      <div>
        <label className="label">Monthly Income (Salary / Rent / Pension)</label>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="number"
            className="input-field"
            value={numVal('monthly_income')}
            onChange={(e) => numChange('monthly_income', e.target.value)}
            onBlur={() => numBlur('monthly_income')}
            min={0}
            step={5000}
            placeholder="50,000"
          />
        </div>
      </div>

      {/* Current Net Worth */}
      <div>
        <label className="label">Current Net Worth</label>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">₹</span>
          <input
            type="number"
            className="input-field"
            value={numVal('current_networth')}
            onChange={(e) => numChange('current_networth', e.target.value)}
            onBlur={() => numBlur('current_networth')}
            step={100000}
            placeholder="0"
          />
        </div>
        <p className="text-xs text-slate-500 mt-1">Your total savings, investments &amp; assets today (can be negative)</p>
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
            type="number"
            className="input-field"
            value={numVal('income_growth_value')}
            onChange={(e) => numChange('income_growth_value', e.target.value)}
            onBlur={() => numBlur('income_growth_value')}
            min={0}
            step={inputs.income_growth_type === 'percentage' ? 0.5 : 500}
            placeholder={inputs.income_growth_type === 'percentage' ? '8' : '5000'}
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
