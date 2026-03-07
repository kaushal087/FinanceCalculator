import React from 'react';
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
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🏦</span>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">Financial Freedom Calculator</h1>
              <p className="text-xs text-slate-400">Determine the exact corpus to sustain your lifestyle forever</p>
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
          Financial Freedom Calculator • All calculations are client-side for v1 •
          Results are for informational purposes only, not financial advice.
        </footer>
      </main>
    </div>
  );
}
