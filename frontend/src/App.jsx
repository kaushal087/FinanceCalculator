import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import './index.css';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { useCalculator } from './hooks/useCalculator';
import InputPanel from './components/InputPanel';
import BigExpensePlanner from './components/BigExpensePlanner';
import BigIncomePlanner from './components/BigIncomePlanner';
import {
  CurrentNWChart,
  IncomeExpenseChart,
  ComparativeNetWorthChart,
} from './components/Charts';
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

/* ── Dark / Light mode toggle switch ─────────────────────────────── */
function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none" title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
      <span className="text-xs text-slate-400 font-medium">Theme</span>
      {/* toggle track */}
      <button
        role="switch"
        aria-checked={isDark}
        onClick={toggleTheme}
        aria-label="Toggle colour theme"
        className="relative inline-flex items-center w-12 h-6 rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400"
        style={{
          backgroundColor: isDark ? '#334155' : '#d1d5db',
          borderColor:     isDark ? '#475569' : '#9ca3af',
        }}
      >
        {/* sliding thumb */}
        <span
          className="absolute flex items-center justify-center w-5 h-5 rounded-full shadow-sm text-[11px] transition-transform"
          style={{
            transform: isDark ? 'translateX(26px)' : 'translateX(2px)',
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
          }}
        >
          {isDark ? '🌙' : '☀️'}
        </span>
      </button>
    </label>
  );
}

function FFMeaning() {
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const ref    = useRef(null);

  function calcPos() {
    if (!btnRef.current) return;
    const r     = btnRef.current.getBoundingClientRect();
    const TIP_W = 320;
    const MARGIN = 8;
    const left  = Math.min(r.left, window.innerWidth - TIP_W - MARGIN);
    setPos({ top: r.bottom + 6, left: Math.max(MARGIN, left) });
  }

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [open]);

  // Position on open, then reposition on scroll/resize so it tracks the button
  useEffect(() => {
    if (!open) return;
    calcPos();
    window.addEventListener('scroll', calcPos, true);
    window.addEventListener('resize', calcPos);
    return () => {
      window.removeEventListener('scroll', calcPos, true);
      window.removeEventListener('resize', calcPos);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <span ref={ref} className="relative inline-flex items-center">
      <button
        ref={btnRef}
        onClick={(e) => { e.stopPropagation(); setOpen((p) => !p); }}
        className="ml-2 w-5 h-5 rounded-full bg-slate-700 hover:bg-slate-600 text-blue-300 hover:text-blue-200 text-[13px] font-bold leading-none flex items-center justify-center transition-colors"
        title="How this calculator works"
        aria-label="How this calculator works"
      >ℹ</button>
      {open && createPortal(
        <div style={{ position: 'fixed', top: pos.top, left: pos.left, width: 320, zIndex: 9999 }}
          className="bg-slate-800 border border-slate-600 rounded-xl p-4 shadow-2xl text-xs text-slate-300 leading-relaxed space-y-3">
          <p className="font-bold text-white text-sm">📊 Finance Calculator — How it works</p>

          <div>
            <p className="text-slate-200 font-semibold mb-0.5">🎯 Goal</p>
            <p>Find your <span className="text-blue-300 font-medium">Freedom Year</span> — when your invested wealth generates enough returns to cover all living costs forever, without needing a salary.</p>
          </div>

          <div>
            <p className="text-slate-200 font-semibold mb-0.5">⚙️ Your Profile</p>
            <p>Enter income, expenses, EMIs, return rate &amp; inflation. <span className="text-amber-300">Lifestyle expenses</span> grow with inflation each year. <span className="text-orange-300">EMIs</span> are fixed — no inflation — and active only during their year range.</p>
          </div>

          <div>
            <p className="text-slate-200 font-semibold mb-0.5">🎯 Big Expenses &amp; 💸 Big Incomes</p>
            <p>One-off future events: weddings, car, home down payment, inheritance, property sale. Each shifts your freedom year — expenses delay it, windfalls accelerate it.</p>
          </div>

          <div>
            <p className="text-slate-200 font-semibold mb-0.5">💰 Chart 1 — Net Worth vs Expenses</p>
            <p>Tracks your net worth year by year. Freedom is reached when the net worth line crosses the required corpus — your investments can then self-fund your lifestyle.</p>
          </div>

          <div>
            <p className="text-slate-200 font-semibold mb-0.5">🌡️ Chart 2 — 9 Scenarios</p>
            <p>Stress-tests your plan across 3 return rates (10/11/12%) × 3 inflation rates (6/7/8%). See how your net worth holds up under every combination.</p>
          </div>

          <div>
            <p className="text-slate-200 font-semibold mb-0.5">📉 Chart 3 — Expense-Only Corpus</p>
            <p>Worst case: you earn nothing from today. Shows the lump sum needed to fund all expenses until your chosen horizon, depleting to ₹0 exactly at the end.</p>
          </div>

          <p className="text-slate-500 border-t border-slate-700 pt-2">All calculations run in your browser. Nothing is sent anywhere.</p>
        </div>,
        document.body
      )}
    </span>
  );
}

function AppInner() {
  const [legalOpen, setLegalOpen] = useState(false);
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
    addEmi,
    updateEmi,
    removeEmi,
    addSalaryGrowthReset,
    updateSalaryGrowthReset,
    removeSalaryGrowthReset,
    addReturnRateReset,
    updateReturnRateReset,
    removeReturnRateReset,
    addInflationRateReset,
    updateInflationRateReset,
    removeInflationRateReset,
  } = useCalculator();

  const apiResults = results?.results || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {legalOpen && <LegalOverlay onClose={() => setLegalOpen(false)} />}

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 relative">
            <img src="/favicon.svg" alt="₹" className="w-9 h-9 object-contain" />
            <div>
              <h1 className="text-lg font-bold text-white leading-tight flex items-center gap-1">
                Finance Calculator
                <span className="text-[10px] font-semibold tracking-widest uppercase bg-blue-600/30 text-blue-300 border border-blue-500/40 px-1.5 py-0.5 rounded-full leading-none">BETA</span>
                <FFMeaning />
              </h1>
              <p className="hidden sm:block text-xs text-slate-400">Know your number. Plan your path to financial freedom.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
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
              emis={inputs.emis ?? []}
              onAddEmi={addEmi}
              onUpdateEmi={updateEmi}
              onRemoveEmi={removeEmi}
              salaryGrowthResets={inputs.salary_growth_resets ?? []}
              onAddSalaryGrowthReset={addSalaryGrowthReset}
              onUpdateSalaryGrowthReset={updateSalaryGrowthReset}
              onRemoveSalaryGrowthReset={removeSalaryGrowthReset}
              returnRateResets={inputs.return_rate_resets ?? []}
              onAddReturnRateReset={addReturnRateReset}
              onUpdateReturnRateReset={updateReturnRateReset}
              onRemoveReturnRateReset={removeReturnRateReset}
              inflationRateResets={inputs.inflation_rate_resets ?? []}
              onAddInflationRateReset={addInflationRateReset}
              onUpdateInflationRateReset={updateInflationRateReset}
              onRemoveInflationRateReset={removeInflationRateReset}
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

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}
