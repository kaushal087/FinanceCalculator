import React, { useState } from 'react';
import { formatINR, formatCompact } from '../utils/format';
import { annualEmiAtYear } from '../utils/calc';

export default function FormulaExplainer({ inputs, results }) {
  const [open, setOpen] = useState(false);

  const returnRate = inputs.return_rate ?? 12;
  const r12 = results?.[String(returnRate)] || (results ? Object.values(results)[0] : null);

  const emiAtY0    = annualEmiAtYear(0, inputs.emis ?? []); // total annual EMI active today
  const monthlyEmiY0 = emiAtY0 / 12;
  const annualExp = r12
    ? r12.annual_expense_y0.toLocaleString('en-IN')
    : (inputs.monthly_expense * 12 + emiAtY0).toLocaleString('en-IN');
  const annualInc = (inputs.monthly_income * 12).toLocaleString('en-IN');
  const netExp = r12 ? r12.net_expense_y0.toLocaleString('en-IN') : '—';
  const realReturn = r12 ? r12.real_return : '—';
  const baseCorpus = r12 ? formatINR(r12.base_corpus) : '—';
  const bigPv = r12 ? formatINR(r12.big_expense_pv) : '—';
  const totalCorpus = r12 ? formatINR(r12.total_corpus) : '—';

  return (
    <div className="card border-blue-800">
      <button
        onClick={() => setOpen((p) => !p)}
        className="w-full flex items-center justify-between text-left"
      >
        <span className="text-sm font-bold text-blue-300 flex items-center gap-2">
          <span>📐</span> How is this calculated? (Formula Explainer)
        </span>
        <span className="text-slate-400 transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}>
          ▼
        </span>
      </button>

      {open && (
        <div className="mt-4 space-y-4 text-sm">
          <div className="bg-slate-800 rounded-lg p-4 font-mono text-blue-200 text-xs leading-relaxed">
            <div className="text-slate-400 mb-2">// Core Perpetuity Formula</div>
            <div>Corpus = Annual_Net_Expense ÷ (Return_Rate − Inflation_Rate)</div>
            <div className="mt-2 text-slate-400">// Where:</div>
            <div>Annual_Net_Expense  = Total_Annual_Expenses − Annual_Income</div>
            <div>Return_Rate         = Expected portfolio return (e.g. {returnRate}%)</div>
            <div>Inflation_Rate      = Expected inflation (e.g. 6%)</div>
            <div className="mt-2 text-slate-400">// Big expense adjustment:</div>
            <div>PV_Big_Expense = Future_Amount ÷ (1 + Return_Rate)^Year</div>
            <div>Total_Corpus = Base_Corpus + Σ PV_Big_Expenses</div>
          </div>

          {r12 && (
            <div className="border border-slate-700 rounded-lg p-4 space-y-2">
              <div className="text-slate-300 font-semibold">📊 Live Example with Your Numbers:</div>
              <table className="w-full text-xs text-slate-300 border-collapse">
                <tbody>
                  <tr className="border-b border-slate-700">
                    <td className="py-1.5 text-slate-400">
                      Annual Expense (₹{inputs.monthly_expense.toLocaleString('en-IN')}/mo lifestyle
                      {monthlyEmiY0 > 0 ? ` + ₹${Math.round(monthlyEmiY0).toLocaleString('en-IN')}/mo EMI (yr 0)` : ''}
                      {' '}× 12)
                    </td>
                    <td className="py-1.5 text-right font-mono">₹{annualExp}</td>
                  </tr>
                  <tr className="border-b border-slate-700">
                    <td className="py-1.5 text-slate-400">Annual Income (₹{inputs.monthly_income.toLocaleString('en-IN')}/mo × 12)</td>
                    <td className="py-1.5 text-right font-mono">₹{annualInc}</td>
                  </tr>
                  <tr className="border-b border-slate-700">
                    <td className="py-1.5 text-slate-400 font-semibold">Net Annual Expense (Expense − Income)</td>
                    <td className="py-1.5 text-right font-mono text-yellow-300">₹{netExp}</td>
                  </tr>
                  <tr className="border-b border-slate-700">
                    <td className="py-1.5 text-slate-400">Real Return ({returnRate}% − {inputs.inflation_rate}%)</td>
                    <td className="py-1.5 text-right font-mono text-green-300">{realReturn}%</td>
                  </tr>
                  <tr className="border-b border-slate-700">
                    <td className="py-1.5 text-slate-400">Base Corpus (Net Exp ÷ Real Return)</td>
                    <td className="py-1.5 text-right font-mono text-blue-300">{baseCorpus}</td>
                  </tr>
                  <tr className="border-b border-slate-700">
                    <td className="py-1.5 text-slate-400">Big Expenses PV</td>
                    <td className="py-1.5 text-right font-mono text-purple-300">{bigPv}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-bold text-slate-200">Total Corpus Required (@{returnRate}%)</td>
                    <td className="py-1.5 text-right font-mono font-bold text-white text-base">{totalCorpus}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="text-xs text-slate-500 leading-relaxed">
            <strong className="text-slate-400">Note:</strong> The perpetuity formula assumes the corpus is invested
            and earns a constant real return forever. In practice, use the safe corpus (+20% buffer)
            to account for market volatility and sequence-of-returns risk.
            Income growth reduces the net withdrawal over time, which is why the crossover year matters.
          </div>
        </div>
      )}
    </div>
  );
}
