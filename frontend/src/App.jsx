import React, { useState, useEffect, useRef } from 'react';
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

function LegalOverlay({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-lg w-full mx-4 p-6 text-sm text-slate-300 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-500 hover:text-slate-200 text-lg leading-none font-bold"
          aria-label="Close"
        >✕</button>

        <div className="flex items-center gap-2">
          <span className="text-xl">⚖️</span>
          <h2 className="text-base font-bold text-white">Legal &amp; Disclaimer</h2>
        </div>

        <div className="space-y-3 leading-relaxed">
          <p>
            <span className="font-semibold text-amber-300">Not financial advice.</span>{' '}
            This tool is for informational and educational purposes only. Nothing here constitutes personalised financial, tax, or investment advice. Please consult a SEBI-registered financial planner before making any investment decisions.
          </p>
          <p>
            <span className="font-semibold text-amber-300">Beta product.</span>{' '}
            This calculator is in active development. Projections are mathematical estimates based on your inputs and simplified assumptions — they may not account for all real-world variables such as tax, market volatility, or life events.
          </p>
          <p>
            <span className="font-semibold text-amber-300">Privacy.</span>{' '}
            All calculations run entirely in your browser. Your inputs are saved locally in your browser&apos;s localStorage so your session persists across page refreshes — no data is ever transmitted to any server or third party.
          </p>
        </div>

        <button
          onClick={onClose}
          className="mt-2 w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-2 rounded-lg transition-colors text-sm"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

function FreedomCelebration() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center pointer-events-none transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="flex flex-col items-center gap-3 select-none">
        <div className="text-6xl animate-bounce">🎉</div>
        <div className="bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 text-slate-900 font-extrabold text-2xl sm:text-3xl px-8 py-4 rounded-2xl shadow-2xl tracking-tight">
          You are Financially Free! 🏆
        </div>
        <div className="text-7xl animate-bounce" style={{ animationDelay: '0.15s' }}>🎊</div>
      </div>
    </div>
  );
}

function FFMeaning() {
  const [open, setOpen] = useState(false);
  return (
    <div className="inline-flex items-center">
      {/* Transparent full-screen backdrop — click anywhere to close */}
      {open && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setOpen(false)}
        />
      )}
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
  const [legalOpen, setLegalOpen] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const wasFreeRef = useRef(false);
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
    addExpenseReset,
    updateExpenseReset,
    removeExpenseReset,
    addIncomeReset,
    updateIncomeReset,
    removeIncomeReset,
  } = useCalculator();

  const apiResults = results?.results || null;

  // Detect when user becomes financially free (networth >= required corpus)
  useEffect(() => {
    if (!apiResults) return;
    const entries = Object.values(apiResults);
    const minCorpus = Math.min(...entries.map((d) => d.total_corpus));
    const nw = Number(inputs.current_networth) || 0;
    const isFree = nw > 0 && minCorpus > 0 && nw >= minCorpus;
    if (isFree && !wasFreeRef.current) {
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 2500);
    }
    wasFreeRef.current = isFree;
  }, [apiResults, inputs.current_networth]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {legalOpen && <LegalOverlay onClose={() => setLegalOpen(false)} />}
      {showCelebration && <FreedomCelebration key={Date.now()} />}

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 relative">
            <img src="/favicon.svg" alt="₹" className="w-9 h-9 object-contain" />
            <div>
              <h1 className="text-lg font-bold text-white leading-tight flex items-center gap-1">
                Finance Calculator
                <FFMeaning />
              </h1>
              <p className="text-xs text-slate-400">Know your number. Plan your path to financial freedom.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setLegalOpen(true)}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 border border-slate-700 hover:border-slate-500 px-3 py-1.5 rounded-lg transition-colors"
              title="Legal disclaimer"
            >
              <span>⚖️</span> Legal
            </button>
            <ShareBar inputs={inputs} results={apiResults} />
          </div>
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
              expenseResets={inputs.expense_resets ?? []}
              onAddExpenseReset={addExpenseReset}
              onUpdateExpenseReset={updateExpenseReset}
              onRemoveExpenseReset={removeExpenseReset}
              incomeResets={inputs.income_resets ?? []}
              onAddIncomeReset={addIncomeReset}
              onUpdateIncomeReset={updateIncomeReset}
              onRemoveIncomeReset={removeIncomeReset}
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
