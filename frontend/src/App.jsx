import React, { useState } from 'react';
import './index.css';
import { useCalculator } from './hooks/useCalculator';
import InputPanel from './components/InputPanel';
import BigExpensePlanner from './components/BigExpensePlanner';
import BigIncomePlanner from './components/BigIncomePlanner';
import {
  CurrentNWChart,
  IncomeExpenseChart,
  ComparativeNetWorthChart,
} from './components/Charts';
import FormulaExplainer from './components/FormulaExplainer';
import ShareBar from './components/ShareBar';

function DisclaimerBanner() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <div className="bg-amber-950/60 border-b border-amber-800/50 text-amber-200 text-xs px-4 py-2 flex items-start gap-3">
      <span className="text-base mt-0.5 shrink-0">⚠️</span>
      <p className="flex-1 leading-relaxed">
        <span className="font-semibold">Disclaimer:</span> This tool is for informational purposes only and does not constitute financial advice.
        Calculations are estimates and may not reflect all real-world variables — please consult a certified financial planner before making investment decisions.
        No data is stored; all projections are computed live in your browser.
      </p>
      <button
        onClick={() => setVisible(false)}
        className="shrink-0 text-amber-400 hover:text-amber-200 font-bold text-sm leading-none mt-0.5"
        aria-label="Dismiss disclaimer"
      >✕</button>
    </div>
  );
}

function FFMeaning() {
  const [open, setOpen] = useState(false);
  return (
    <div className="inline-flex items-center">
      <button
        onClick={() => setOpen((p) => !p)}
        className="ml-2 w-5 h-5 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs font-bold leading-none flex items-center justify-center transition-colors"
        title="What is financial freedom?"
        aria-label="What is financial freedom?"
      >?</button>
      {open && (
        <div className="absolute top-14 left-4 z-50 max-w-sm bg-slate-800 border border-slate-600 rounded-xl p-4 shadow-2xl text-xs text-slate-300 leading-relaxed">
          <p className="font-bold text-white mb-1 text-sm">💡 What is Financial Freedom?</p>
          <p>
            Financial freedom means your invested wealth generates enough passive returns to cover your living expenses — indefinitely — without you needing a salary.
            The key number is your <span className="text-blue-300 font-semibold">required corpus</span>: the lump sum that, invested at a real return above inflation, produces income equal to your annual expenses forever.
          </p>
          <button onClick={() => setOpen(false)} className="mt-3 text-slate-500 hover:text-slate-300">Close</button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const {
    inputs,
    debouncedInputs,
    results,
    loading,
    error,
    updateInput,
    addBigExpense,
    updateBigExpense,
    removeBigExpense,
    addBigIncome,
    updateBigIncome,
    removeBigIncome,
  } = useCalculator();

  const apiResults = results?.results || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Disclaimer */}
      <DisclaimerBanner />

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 relative">
            <span className="text-2xl">🏦</span>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight flex items-center gap-1">
                Finance Calculator
                <FFMeaning />
              </h1>
              <p className="text-xs text-slate-400">Know your number. Plan your path to financial freedom.</p>
            </div>
          </div>
          <ShareBar inputs={inputs} results={apiResults} />
        </div>
      </header>

      <main className="max-w-screen-2xl mx-auto px-4 py-6 space-y-6">
        {/* Loading / Error */}
        {loading && (
          <div className="flex items-center gap-2 text-blue-400 text-sm">
            <span className="animate-spin">⟳</span> Recalculating...
          </div>
        )}
        {error && (
          <div className="bg-red-900/50 border border-red-700 rounded-xl p-3 text-red-300 text-sm">
            ⚠ {error}
          </div>
        )}

        {/* Two-column layout: inputs + results */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Left column: Input + Big expenses */}
          <div className="xl:col-span-1 space-y-5">
            <InputPanel
              inputs={inputs}
              updateInput={updateInput}
            />
            <BigExpensePlanner
              expenses={inputs.big_expenses}
              onAdd={addBigExpense}
              onUpdate={updateBigExpense}
              onRemove={removeBigExpense}
            />
            <BigIncomePlanner
              incomes={inputs.big_incomes}
              onAdd={addBigIncome}
              onUpdate={updateBigIncome}
              onRemove={removeBigIncome}
            />
            <FormulaExplainer inputs={inputs} results={apiResults} />
          </div>

          {/* Right column: Results */}
          <div className="xl:col-span-2 space-y-5">
            <CurrentNWChart inputs={debouncedInputs} />
            <ComparativeNetWorthChart inputs={debouncedInputs} />
            <IncomeExpenseChart inputs={debouncedInputs} />
          </div>
        </div>

        {/* Footer */}
        <footer className="text-center text-xs text-slate-600 py-4 border-t border-slate-800">
          Finance Calculator • Calculations are client-side &amp; approximate •
          Not financial advice — consult a certified planner for personalised guidance.
        </footer>
      </main>
    </div>
  );
}
