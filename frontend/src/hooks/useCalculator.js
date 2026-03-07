import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { decodeURLToState } from '../utils/url';
import { saveState, loadState } from '../utils/storage';

const DEFAULT_STATE = {
  monthly_expense: 70000,
  monthly_income: 100000,
  income_growth_type: 'percentage',
  income_growth_value: 8,
  inflation_rate: 6,
  return_rate: 8,
  current_networth: 0,
  big_expenses: [],
  big_incomes: [],
  expense_resets: [],
  income_resets: [],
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
  if (window.location.search.length > 1) {
    return decodeURLToState(persisted ?? DEFAULT_STATE);
  }
  return persisted ?? DEFAULT_STATE;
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

  const calculate = useCallback(async (inp) => {
    setLoading(true);
    setError(null);
    try {
      const payload = {
        ...inp,
        return_rates: [inp.return_rate],
      };
      const { data } = await axios.post('/api/calculate', payload);
      setResults(data);
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Calculation failed');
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
    setInputs((prev) => ({
      ...prev,
      income_resets: [
        ...(prev.income_resets ?? []),
        {
          id:             Date.now(),
          label:          preset?.label          ?? '',
          year:           preset?.year           ?? 5,
          monthly_income: preset?.monthly_income ?? Math.round(Number(prev.monthly_income) * 0.8),
        },
      ],
    }));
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
  };
}
