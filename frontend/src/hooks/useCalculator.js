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
  projection_years: 45,
  income_stop_year: 45,
};

/**
 * Priority: URL params (shared link) → localStorage → hardcoded defaults.
 * URL params are overlaid on top of localStorage so a shared link always
 * reflects what the sender intended, but any prior local edits seed the rest.
 */
function getInitialState() {
  const persisted = loadState();
  return decodeURLToState(persisted ?? DEFAULT_STATE);
}

export function useCalculator() {
  const [inputs, setInputs] = useState(getInitialState);
  const [debouncedInputs, setDebouncedInputs] = useState(getInitialState);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);
  const displayDebounceRef = useRef(null);
  const saveDebounceRef = useRef(null);

  // Persist inputs to localStorage (debounced 500 ms) on every change.
  useEffect(() => {
    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    saveDebounceRef.current = setTimeout(() => {
      saveState(inputs);
    }, 500);
    return () => clearTimeout(saveDebounceRef.current);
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
  };
}
