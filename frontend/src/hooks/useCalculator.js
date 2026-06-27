import { useState, useEffect, useCallback, useRef } from 'react';
import { decodeURLToState } from '../utils/url';
import { saveState, loadState } from '../utils/storage';
import {
  annualExpenseWithResets,
  annualIncomeWithResets,
  annualEmiAtYear,
  pvOfBigExpenses,
  pvOfBigIncomes,
  safeCorpus,
  cumulativeDiscountFactor,
  getReturnRateAtYear,
} from '../utils/calc';

// ─── Pure JS calculator (replaces Flask backend) ──────────────────────────

function calculateCorpus(inputs, returnRate) {
  const inf     = Number(inputs.inflation_rate);
  const stopY   = Number(inputs.income_stop_year ?? 30);
  const baseExp = Number(inputs.monthly_expense);
  const returnRateResets    = inputs.return_rate_resets || [];
  const inflationRateResets = inputs.inflation_rate_resets || [];

  let rawCorpus    = 0;
  let crossoverYear = null;

  for (let y = 1; y <= stopY; y++) {
    const exp = annualExpenseWithResets(y, baseExp, inf, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(y, inputs.emis ?? []);
    const inc = annualIncomeWithResets(y, inputs, inputs.income_resets);
    const discountFactor = cumulativeDiscountFactor(y, returnRate, returnRateResets);
    rawCorpus += (exp - inc) / discountFactor;
    if (crossoverYear === null && inc >= exp) crossoverYear = y;
  }

  const baseCorpus  = Math.max(rawCorpus, 0);
  const bigExpPv    = pvOfBigExpenses(inputs.big_expenses ?? [], returnRate, returnRateResets);
  const bigIncPv    = pvOfBigIncomes(inputs.big_incomes  ?? [], returnRate, returnRateResets);
  const totalCorpus = Math.max(baseCorpus + bigExpPv - bigIncPv, 0);

  const annualExpY0 = annualExpenseWithResets(0, baseExp, inf, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(0, inputs.emis ?? []);
  const annualIncY0 = annualIncomeWithResets(0, inputs, inputs.income_resets);
  const netExpY0    = annualExpY0 - annualIncY0;
  const realReturn  = returnRate - inf;

  const viability =
    netExpY0 <= 0  ? 'Income covers expenses from start' :
    realReturn > 0 ? 'Viable'                            :
                     'Not viable (return < inflation)';

  return {
    return_rate:       returnRate,
    inflation_rate:    inf,
    real_return:       realReturn,
    annual_expense_y0: annualExpY0,
    annual_income_y0:  annualIncY0,
    net_expense_y0:    netExpY0,
    base_corpus:       baseCorpus,
    big_expense_pv:    bigExpPv,
    big_income_pv:     bigIncPv,
    total_corpus:      totalCorpus,
    safe_corpus:       safeCorpus(totalCorpus),
    viability,
    crossover_year:    crossoverYear,
  };
}

function runCalculations(inp) {
  const returnRate = Number(inp.return_rate);
  return {
    results:     { [String(returnRate)]: calculateCorpus(inp, returnRate) },
    projection:  [],
    sensitivity: {},
  };
}

const DEFAULT_STATE = {
  monthly_expense: 70000,
  emis: [],                  // time-bound EMIs [{id,label,amount,from_year,to_year}] — no inflation applied
  monthly_income: 100000,
  income_growth_type: 'percentage',
  income_growth_value: 5,
  inflation_rate: 6,
  return_rate: 8,
  current_networth: 0,
  big_expenses: [],
  big_incomes: [],
  expense_resets: [],
  income_resets: [],
  salary_growth_resets: [],    // [{id,label,year,growth_value}]
  return_rate_resets: [],      // [{id,label,year,return_rate}]
  inflation_rate_resets: [],   // [{id,label,year,inflation_rate}]
  current_age: 30,
  life_expectancy: 75,
  projection_years: 45,
  income_stop_year: 45,
};

/**
 * Priority: URL params (shared link) → localStorage → hardcoded defaults.
 *
 * - If URL has query params, those override localStorage (shared links work correctly).
 * - Otherwise, localStorage is used as-is (no unnecessary transformation).
 */
function getInitialState() {
  const persisted = loadState();
  // Only pass through decodeURLToState when there are actual URL params in the address bar.
  // Merge with DEFAULT_STATE so new fields (e.g. emis) are always present
  // even when loading state saved before they were introduced.
  const merged = persisted ? { ...DEFAULT_STATE, ...persisted } : DEFAULT_STATE;
  // Migration: if old saved state lacks life_expectancy, derive it from income_stop_year.
  if (persisted && !('life_expectancy' in persisted)) {
    const age = Number(merged.current_age) || 30;
    merged.life_expectancy = age + (Number(merged.income_stop_year) || 45);
  }
  // Keep income_stop_year in sync with age fields.
  merged.income_stop_year = Math.max(1, Number(merged.life_expectancy) - Number(merged.current_age));
  if (window.location.search.length > 1) {
    return decodeURLToState(merged);
  }
  return merged;
}

export function useCalculator() {
  const [inputs, setInputs] = useState(getInitialState);
  const [debouncedInputs, setDebouncedInputs] = useState(getInitialState);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);
  const displayDebounceRef = useRef(null);

  // Persist inputs to localStorage immediately (synchronous) on every change.
  // No debounce — we want the latest value in storage before any potential page unload.
  useEffect(() => {
    saveState(inputs);
  }, [inputs]);

  // Belt-and-suspenders: also save on tab close / navigate away.
  useEffect(() => {
    const handleUnload = () => saveState(inputs);
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [inputs]);

  const calculate = useCallback((inp) => {
    setLoading(true);
    setError(null);
    try {
      const data = runCalculations(inp);
      setResults(data);
    } catch (e) {
      setError(e.message || 'Calculation failed');
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced recalculation on any input change
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      calculate(inputs);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [inputs, calculate]);

  // Separate debounce for chart/display inputs (400 ms) so outputs update
  // smoothly after the user pauses typing rather than on every keystroke.
  useEffect(() => {
    if (displayDebounceRef.current) clearTimeout(displayDebounceRef.current);
    displayDebounceRef.current = setTimeout(() => {
      setDebouncedInputs(inputs);
    }, 400);
    return () => clearTimeout(displayDebounceRef.current);
  }, [inputs]);

  const updateInput = useCallback((key, value) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const addBigExpense = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      big_expenses: [
        ...prev.big_expenses,
        {
          id: Date.now(),
          name:   preset?.label  ?? '',
          year:   preset?.year   ?? 5,
          amount: preset?.amount ?? 1000000,
        },
      ],
    }));
  }, []);

  const updateBigExpense = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      big_expenses: prev.big_expenses.map((be) =>
        be.id === id ? { ...be, [field]: value } : be
      ),
    }));
  }, []);

  const removeBigExpense = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      big_expenses: prev.big_expenses.filter((be) => be.id !== id),
    }));
  }, []);

  const addBigIncome = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      big_incomes: [
        ...prev.big_incomes,
        {
          id: Date.now(),
          name:   preset?.label  ?? '',
          year:   preset?.year   ?? 5,
          amount: preset?.amount ?? 1000000,
        },
      ],
    }));
  }, []);

  const updateBigIncome = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      big_incomes: prev.big_incomes.map((bi) =>
        bi.id === id ? { ...bi, [field]: value } : bi
      ),
    }));
  }, []);

  const removeBigIncome = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      big_incomes: prev.big_incomes.filter((bi) => bi.id !== id),
    }));
  }, []);

  const addIncomeReset = useCallback((preset) => {
    setInputs((prev) => {
      const defaultYear = preset?.year ?? 5;
      const base = Number(prev.monthly_income);
      const growthVal = Number(prev.income_growth_value);
      const projectedAtYear = prev.income_growth_type === 'percentage'
        ? base * Math.pow(1 + growthVal / 100, defaultYear)
        : base + growthVal * defaultYear;
      return {
        ...prev,
        income_resets: [
          ...(prev.income_resets ?? []),
          {
            id:             Date.now(),
            label:          preset?.label          ?? '',
            year:           defaultYear,
            monthly_income: preset?.monthly_income ?? Math.round(projectedAtYear * 0.8),
          },
        ],
      };
    });
  }, []);

  const updateIncomeReset = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      income_resets: (prev.income_resets ?? []).map((ir) =>
        ir.id === id ? { ...ir, [field]: value } : ir
      ),
    }));
  }, []);

  const removeIncomeReset = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      income_resets: (prev.income_resets ?? []).filter((ir) => ir.id !== id),
    }));
  }, []);

  const addExpenseReset = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      expense_resets: [
        ...prev.expense_resets,
        {
          id: Date.now(),
          label:           preset?.label           ?? '',
          year:            preset?.year            ?? 5,
          monthly_expense: preset?.monthly_expense ?? Math.round(Number(prev.monthly_expense) * 0.8),
        },
      ],
    }));
  }, []);

  const updateExpenseReset = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      expense_resets: prev.expense_resets.map((er) =>
        er.id === id ? { ...er, [field]: value } : er
      ),
    }));
  }, []);

  const removeExpenseReset = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      expense_resets: prev.expense_resets.filter((er) => er.id !== id),
    }));
  }, []);

  const addEmi = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      emis: [
        ...(prev.emis ?? []),
        {
          id:        Date.now(),
          label:     preset?.label     ?? '',
          amount:    preset?.amount    ?? 20000,
          from_year: preset?.from_year ?? 0,
          to_year:   preset?.to_year   ?? 20,
        },
      ],
    }));
  }, []);

  const updateEmi = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      emis: (prev.emis ?? []).map((e) =>
        e.id === id ? { ...e, [field]: value } : e
      ),
    }));
  }, []);

  const removeEmi = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      emis: (prev.emis ?? []).filter((e) => e.id !== id),
    }));
  }, []);

  // ── Salary Growth Resets ──
  const addSalaryGrowthReset = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      salary_growth_resets: [
        ...(prev.salary_growth_resets ?? []),
        {
          id:           Date.now(),
          label:        preset?.label        ?? '',
          year:         preset?.year         ?? 5,
          growth_value: preset?.growth_value ?? Number(prev.income_growth_value),
        },
      ],
    }));
  }, []);

  const updateSalaryGrowthReset = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      salary_growth_resets: (prev.salary_growth_resets ?? []).map((r) =>
        r.id === id ? { ...r, [field]: value } : r
      ),
    }));
  }, []);

  const removeSalaryGrowthReset = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      salary_growth_resets: (prev.salary_growth_resets ?? []).filter((r) => r.id !== id),
    }));
  }, []);

  // ── Return Rate Resets ──
  const addReturnRateReset = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      return_rate_resets: [
        ...(prev.return_rate_resets ?? []),
        {
          id:          Date.now(),
          label:       preset?.label       ?? '',
          year:        preset?.year        ?? 5,
          return_rate: preset?.return_rate  ?? Number(prev.return_rate),
        },
      ],
    }));
  }, []);

  const updateReturnRateReset = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      return_rate_resets: (prev.return_rate_resets ?? []).map((r) =>
        r.id === id ? { ...r, [field]: value } : r
      ),
    }));
  }, []);

  const removeReturnRateReset = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      return_rate_resets: (prev.return_rate_resets ?? []).filter((r) => r.id !== id),
    }));
  }, []);

  // ── Inflation Rate Resets ──
  const addInflationRateReset = useCallback((preset) => {
    setInputs((prev) => ({
      ...prev,
      inflation_rate_resets: [
        ...(prev.inflation_rate_resets ?? []),
        {
          id:             Date.now(),
          label:          preset?.label          ?? '',
          year:           preset?.year           ?? 5,
          inflation_rate: preset?.inflation_rate  ?? Number(prev.inflation_rate),
        },
      ],
    }));
  }, []);

  const updateInflationRateReset = useCallback((id, field, value) => {
    setInputs((prev) => ({
      ...prev,
      inflation_rate_resets: (prev.inflation_rate_resets ?? []).map((r) =>
        r.id === id ? { ...r, [field]: value } : r
      ),
    }));
  }, []);

  const removeInflationRateReset = useCallback((id) => {
    setInputs((prev) => ({
      ...prev,
      inflation_rate_resets: (prev.inflation_rate_resets ?? []).filter((r) => r.id !== id),
    }));
  }, []);

  return {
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
  };
}
