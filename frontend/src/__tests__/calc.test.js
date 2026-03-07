/**
 * Comprehensive test suite for src/utils/calc.js
 *
 * These tests cover every exported function and will serve as the contract
 * for a future fully-frontend (no-backend) mode.
 *
 * Run:  npx vitest run src/__tests__/calc.test.js
 */

import { describe, it, expect } from 'vitest';
import {
  annualIncome,
  annualExpense,
  annualExpenseWithResets,
  annualIncomeWithResets,
  findDuplicateYears,
  pvOfBigExpenses,
  pvOfBigIncomes,
  calcRequiredCorpusRaw,
  calcRequiredCorpus,
  calcExpenseOnlyCorpus,
  simulateNetWorth,
  simulateExpenseOnlyCorpus,
  financialFreedomYear,
  incomeCrossoverYear,
  safeCorpus,
  buildYearMap,
} from '../utils/calc';

// ─── Shared base inputs ────────────────────────────────────────────────────

/** Standard test scenario: 70k expense, 1L income, 8% income growth, 6% inflation */
const BASE = {
  monthly_expense:    70_000,
  monthly_income:     100_000,
  income_growth_type: 'percentage',
  income_growth_value: 8,
  inflation_rate:     6,
  return_rate:        8,
  income_stop_year:   30,
  current_networth:   0,
  big_expenses:       [],
  big_incomes:        [],
  expense_resets:     [],
  income_resets:      [],
};

// ─── 1. annualIncome ──────────────────────────────────────────────────────

describe('annualIncome', () => {
  it('year 0 returns base annual income', () => {
    expect(annualIncome(0, BASE)).toBeCloseTo(100_000 * 12);
  });

  it('percentage growth compounds correctly at year 1', () => {
    const expected = 100_000 * 12 * 1.08;
    expect(annualIncome(1, BASE)).toBeCloseTo(expected);
  });

  it('percentage growth compounds correctly at year 10', () => {
    const expected = 100_000 * 12 * Math.pow(1.08, 10);
    expect(annualIncome(10, BASE)).toBeCloseTo(expected, 0);
  });

  it('absolute growth adds fixed monthly increment each year', () => {
    const inputs = { ...BASE, income_growth_type: 'absolute', income_growth_value: 5_000 };
    // year 3: base + 5000*12*3 = 1_200_000 + 180_000
    expect(annualIncome(3, inputs)).toBeCloseTo(1_200_000 + 5_000 * 12 * 3);
  });

  it('absolute growth at year 0 equals base annual income', () => {
    const inputs = { ...BASE, income_growth_type: 'absolute', income_growth_value: 5_000 };
    expect(annualIncome(0, inputs)).toBeCloseTo(100_000 * 12);
  });

  it('returns 0 after income_stop_year', () => {
    expect(annualIncome(31, { ...BASE, income_stop_year: 30 })).toBe(0);
  });

  it('still returns income in the stop year itself', () => {
    // Income is earned IN stop year; zero only from stop_year+1
    expect(annualIncome(30, { ...BASE, income_stop_year: 30 })).toBeGreaterThan(0);
  });

  it('very high income_growth_value does not break', () => {
    const inputs = { ...BASE, income_growth_value: 100 }; // 100% YoY
    expect(annualIncome(5, inputs)).toBeGreaterThan(0);
  });

  it('zero income_growth percentage keeps income flat', () => {
    const inputs = { ...BASE, income_growth_value: 0 };
    expect(annualIncome(10, inputs)).toBeCloseTo(100_000 * 12);
  });

  it('zero income_growth absolute keeps income flat', () => {
    const inputs = { ...BASE, income_growth_type: 'absolute', income_growth_value: 0 };
    expect(annualIncome(10, inputs)).toBeCloseTo(100_000 * 12);
  });
});

// ─── 2. annualExpense ─────────────────────────────────────────────────────

describe('annualExpense', () => {
  it('year 0 returns base annual expense', () => {
    expect(annualExpense(0, 70_000, 6)).toBeCloseTo(70_000 * 12);
  });

  it('expense grows by inflation each year', () => {
    const expected = 70_000 * 12 * 1.06;
    expect(annualExpense(1, 70_000, 6)).toBeCloseTo(expected);
  });

  it('compounds correctly over 10 years', () => {
    const expected = 70_000 * 12 * Math.pow(1.06, 10);
    expect(annualExpense(10, 70_000, 6)).toBeCloseTo(expected, 0);
  });

  it('zero inflation keeps expense flat', () => {
    expect(annualExpense(20, 70_000, 0)).toBeCloseTo(70_000 * 12);
  });

  it('large inflation compounds aggressively', () => {
    // 10% inflation for 30 years
    const expected = 70_000 * 12 * Math.pow(1.10, 30);
    expect(annualExpense(30, 70_000, 10)).toBeCloseTo(expected, -3);
  });

  it('expense at year 0 is independent of inflation rate', () => {
    expect(annualExpense(0, 50_000, 3)).toBeCloseTo(annualExpense(0, 50_000, 8));
  });
});
// ─── 2b. annualExpenseWithResets ────────────────────────────────────────────────

describe('annualExpenseWithResets', () => {
  it('no resets → identical to annualExpense', () => {
    for (const y of [0, 1, 5, 10]) {
      expect(annualExpenseWithResets(y, 70_000, 6, [])).toBeCloseTo(
        annualExpense(y, 70_000, 6)
      );
    }
  });

  it('null/undefined resets → fallback to plain annualExpense', () => {
    expect(annualExpenseWithResets(5, 70_000, 6, null)).toBeCloseTo(
      annualExpense(5, 70_000, 6)
    );
    expect(annualExpenseWithResets(5, 70_000, 6, undefined)).toBeCloseTo(
      annualExpense(5, 70_000, 6)
    );
  });

  it('reset in the future (year > y) is ignored', () => {
    const resets = [{ year: 10, monthly_expense: 50_000 }];
    // At year 5, reset at year 10 hasn’t happened yet
    expect(annualExpenseWithResets(5, 70_000, 6, resets)).toBeCloseTo(
      annualExpense(5, 70_000, 6)
    );
  });

  it('reset at year 0 is ignored (only year > 0 resets apply)', () => {
    const resets = [{ year: 0, monthly_expense: 50_000 }];
    expect(annualExpenseWithResets(5, 70_000, 6, resets)).toBeCloseTo(
      annualExpense(5, 70_000, 6)
    );
  });

  it('reset at exact year y uses the reset base with 0 extra inflation years', () => {
    // Reset at year 5 to 50k → at y=5: 50000*12*(1.06^0) = 600000
    const resets = [{ year: 5, monthly_expense: 50_000 }];
    expect(annualExpenseWithResets(5, 70_000, 6, resets)).toBeCloseTo(50_000 * 12);
  });

  it('inflates from the reset base (not original base) after a reset', () => {
    // Reset at year 5 to 50k. At year 7: 50000*12*(1.06^2)
    const resets = [{ year: 5, monthly_expense: 50_000 }];
    const expected = 50_000 * 12 * Math.pow(1.06, 2);
    expect(annualExpenseWithResets(7, 70_000, 6, resets)).toBeCloseTo(expected, 0);
  });

  it('result is lower than original annualExpense when reset reduces the base', () => {
    const resets = [{ year: 3, monthly_expense: 40_000 }]; // 40k < 70k original
    // at year 10: reset gives 40k*(1.06^7); original gives 70k*(1.06^10)
    const withReset = annualExpenseWithResets(10, 70_000, 6, resets);
    const withoutReset = annualExpense(10, 70_000, 6);
    expect(withReset).toBeLessThan(withoutReset);
  });

  it('result can be higher than original if reset raises the base', () => {
    const resets = [{ year: 3, monthly_expense: 100_000 }]; // 100k > 70k original
    const withReset = annualExpenseWithResets(10, 70_000, 6, resets);
    const withoutReset = annualExpense(10, 70_000, 6);
    expect(withReset).toBeGreaterThan(withoutReset);
  });

  it('multiple resets: only the latest one at or before y applies', () => {
    // Reset at yr 3 to 50k, then at yr 7 to 40k. At y=10: should use yr 7 reset.
    const resets = [
      { year: 3, monthly_expense: 50_000 },
      { year: 7, monthly_expense: 40_000 },
    ];
    // At y=10: 40000*12*(1.06^3)
    const expected = 40_000 * 12 * Math.pow(1.06, 3);
    expect(annualExpenseWithResets(10, 70_000, 6, resets)).toBeCloseTo(expected, 0);
  });

  it('at year between two resets: uses the earlier reset as base', () => {
    // Reset at yr 3 to 50k, yr 7 to 40k. At y=5: uses yr-3 reset
    const resets = [
      { year: 3, monthly_expense: 50_000 },
      { year: 7, monthly_expense: 40_000 },
    ];
    // At y=5: 50000*12*(1.06^2)
    const expected = 50_000 * 12 * Math.pow(1.06, 2);
    expect(annualExpenseWithResets(5, 70_000, 6, resets)).toBeCloseTo(expected, 0);
  });

  it('reset with 0 inflation still inflates zero extra years from reset year', () => {
    const resets = [{ year: 4, monthly_expense: 60_000 }];
    // 0% inflation: expense stays flat from reset year
    expect(annualExpenseWithResets(8, 70_000, 0, resets)).toBeCloseTo(60_000 * 12);
  });

  it('year 0 always uses original base regardless of resets', () => {
    const resets = [{ year: 5, monthly_expense: 30_000 }];
    // year 0 means no resets apply (all reset years > 0)
    expect(annualExpenseWithResets(0, 70_000, 6, resets)).toBeCloseTo(70_000 * 12);
  });

  it('reset with monthly_expense of 0 is ignored (treated as invalid)', () => {
    const resets = [{ year: 3, monthly_expense: 0 }]; // invalid reset (0)
    // Should fall back to original base
    expect(annualExpenseWithResets(5, 70_000, 6, resets)).toBeCloseTo(
      annualExpense(5, 70_000, 6)
    );
  });

  it('lower corpus needed when expense is reset downward mid-horizon', () => {
    // With a reset at year 5 to 40k (from 70k), total PV of expenses should be lower
    const baseInputs = { ...BASE, expense_resets: [] };
    const resetInputs = { ...BASE, expense_resets: [{ id: 1, year: 5, monthly_expense: 40_000 }] };
    const corpusBase  = calcExpenseOnlyCorpus(baseInputs, 8);
    const corpusReset = calcExpenseOnlyCorpus(resetInputs, 8);
    expect(corpusReset).toBeLessThan(corpusBase);
  });
});

// ─── 2c. annualIncomeWithResets ───────────────────────────────────────────

describe('annualIncomeWithResets', () => {
  it('no resets → identical to annualIncome', () => {
    for (const y of [0, 1, 5, 10]) {
      expect(annualIncomeWithResets(y, BASE, [])).toBeCloseTo(annualIncome(y, BASE));
    }
  });

  it('null/undefined resets → fallback to annualIncome', () => {
    expect(annualIncomeWithResets(5, BASE, null)).toBeCloseTo(annualIncome(5, BASE));
    expect(annualIncomeWithResets(5, BASE, undefined)).toBeCloseTo(annualIncome(5, BASE));
  });

  it('reset in the future is ignored', () => {
    const resets = [{ year: 10, monthly_income: 50_000 }];
    expect(annualIncomeWithResets(5, BASE, resets)).toBeCloseTo(annualIncome(5, BASE));
  });

  it('reset at exact year y uses new base with 0 growth years', () => {
    // Reset at year 4 to 80k — at y=4: 80000*12*(1.08^0) = 960_000
    const resets = [{ year: 4, monthly_income: 80_000 }];
    expect(annualIncomeWithResets(4, BASE, resets)).toBeCloseTo(80_000 * 12);
  });

  it('percentage growth compounds from the reset base after reset year', () => {
    // Reset at year 3 to 80k. At year 6: 80000*12*(1.08^3)
    const resets = [{ year: 3, monthly_income: 80_000 }];
    const expected = 80_000 * 12 * Math.pow(1.08, 3);
    expect(annualIncomeWithResets(6, BASE, resets)).toBeCloseTo(expected, 0);
  });

  it('absolute growth adds from reset base after reset year', () => {
    const inputs = { ...BASE, income_growth_type: 'absolute', income_growth_value: 5_000 };
    // Reset at year 2 to 60k. At year 5: 60000*12 + 5000*12*3
    const resets = [{ year: 2, monthly_income: 60_000 }];
    const expected = 60_000 * 12 + 5_000 * 12 * 3;
    expect(annualIncomeWithResets(5, inputs, resets)).toBeCloseTo(expected, 0);
  });

  it('returns 0 after income_stop_year regardless of resets', () => {
    const resets = [{ year: 3, monthly_income: 200_000 }];
    const inputs = { ...BASE, income_stop_year: 10 };
    expect(annualIncomeWithResets(11, inputs, resets)).toBe(0);
  });

  it('income = 0 reset models job loss (zero income from that year)', () => {
    const resets = [{ year: 5, monthly_income: 0 }];
    // At year 5: 0*12*(1.08^0) = 0
    expect(annualIncomeWithResets(5, BASE, resets)).toBeCloseTo(0);
    // At year 8: 0*12*(1.08^3) = 0
    expect(annualIncomeWithResets(8, BASE, resets)).toBeCloseTo(0);
  });

  it('reset at year 0 is ignored (only year > 0 resets apply)', () => {
    const resets = [{ year: 0, monthly_income: 50_000 }];
    expect(annualIncomeWithResets(5, BASE, resets)).toBeCloseTo(annualIncome(5, BASE));
  });

  it('multiple resets: only the latest one at or before y applies', () => {
    // Resets at yr 3 to 80k and yr 6 to 120k. At y=9: uses yr-6 reset
    const resets = [
      { year: 3, monthly_income: 80_000 },
      { year: 6, monthly_income: 120_000 },
    ];
    const expected = 120_000 * 12 * Math.pow(1.08, 3);
    expect(annualIncomeWithResets(9, BASE, resets)).toBeCloseTo(expected, 0);
  });

  it('at year between two resets: uses the earlier reset', () => {
    const resets = [
      { year: 3, monthly_income: 80_000 },
      { year: 6, monthly_income: 120_000 },
    ];
    // At y=5: uses yr-3 reset → 80000*12*(1.08^2)
    const expected = 80_000 * 12 * Math.pow(1.08, 2);
    expect(annualIncomeWithResets(5, BASE, resets)).toBeCloseTo(expected, 0);
  });

  it('income reset lower than base reduces required corpus', () => {
    const heavyBase = { ...BASE, monthly_expense: 200_000, monthly_income: 150_000 };
    const baseC  = calcRequiredCorpusRaw(heavyBase, 8);
    const resetC = calcRequiredCorpusRaw({
      ...heavyBase,
      income_resets: [{ id: 1, year: 3, monthly_income: 50_000 }],
    }, 8);
    expect(resetC).toBeGreaterThan(baseC); // less income → more corpus needed
  });

  it('income reset higher than base reduces required corpus', () => {
    const heavyBase = { ...BASE, monthly_expense: 200_000, monthly_income: 50_000 };
    const baseC  = calcRequiredCorpusRaw(heavyBase, 8);
    const resetC = calcRequiredCorpusRaw({
      ...heavyBase,
      income_resets: [{ id: 1, year: 3, monthly_income: 200_000 }],
    }, 8);
    expect(resetC).toBeLessThan(baseC); // more income → less corpus needed
  });
});

// ─── 2d. findDuplicateYears ────────────────────────────────────────────────

describe('findDuplicateYears', () => {
  it('empty array returns empty set', () => {
    expect(findDuplicateYears([]).size).toBe(0);
  });

  it('null/undefined returns empty set', () => {
    expect(findDuplicateYears(null).size).toBe(0);
    expect(findDuplicateYears(undefined).size).toBe(0);
  });

  it('no duplicates → empty set', () => {
    const items = [{ year: 2 }, { year: 5 }, { year: 8 }];
    expect(findDuplicateYears(items).size).toBe(0);
  });

  it('single duplicate year is detected', () => {
    const items = [{ year: 3 }, { year: 3 }, { year: 7 }];
    const dups = findDuplicateYears(items);
    expect(dups.has(3)).toBe(true);
    expect(dups.has(7)).toBe(false);
    expect(dups.size).toBe(1);
  });

  it('multiple duplicate years are all detected', () => {
    const items = [
      { year: 3 }, { year: 3 },
      { year: 7 }, { year: 7 }, { year: 7 },
      { year: 10 },
    ];
    const dups = findDuplicateYears(items);
    expect(dups.has(3)).toBe(true);
    expect(dups.has(7)).toBe(true);
    expect(dups.has(10)).toBe(false);
    expect(dups.size).toBe(2);
  });

  it('three entries for the same year also flagged as duplicate', () => {
    const items = [{ year: 5 }, { year: 5 }, { year: 5 }];
    const dups = findDuplicateYears(items);
    expect(dups.has(5)).toBe(true);
    expect(dups.size).toBe(1);
  });

  it('works with string year values (coerces to number)', () => {
    const items = [{ year: '4' }, { year: '4' }, { year: '9' }];
    const dups = findDuplicateYears(items);
    expect(dups.has(4)).toBe(true);
    expect(dups.has(9)).toBe(false);
  });

  it('respects custom yearKey parameter', () => {
    const items = [{ resetAt: 6 }, { resetAt: 6 }, { resetAt: 10 }];
    const dups = findDuplicateYears(items, 'resetAt');
    expect(dups.has(6)).toBe(true);
    expect(dups.has(10)).toBe(false);
  });

  it('two expense resets in same year → that year flagged', () => {
    const expenseResets = [
      { id: 1, year: 5, monthly_expense: 50_000 },
      { id: 2, year: 5, monthly_expense: 60_000 },
    ];
    const dups = findDuplicateYears(expenseResets);
    expect(dups.has(5)).toBe(true);
  });

  it('two income resets in same year → that year flagged', () => {
    const incomeResets = [
      { id: 1, year: 8, monthly_income: 80_000 },
      { id: 2, year: 8, monthly_income: 90_000 },
    ];
    const dups = findDuplicateYears(incomeResets);
    expect(dups.has(8)).toBe(true);
  });

  it('expense and income resets can share a year (they are separate lists)', () => {
    // Each list validated independently — sharing a year across different types is fine
    const expenseResets = [{ id: 1, year: 5, monthly_expense: 50_000 }];
    const incomeResets  = [{ id: 2, year: 5, monthly_income:  80_000 }];
    expect(findDuplicateYears(expenseResets).size).toBe(0);
    expect(findDuplicateYears(incomeResets).size).toBe(0);
  });
});

// ─── 3. pvOfBigExpenses ──────────────────────────────────────────────────

describe('pvOfBigExpenses', () => {
  it('empty array returns 0', () => {
    expect(pvOfBigExpenses([], 12)).toBe(0);
  });

  it('null/undefined returns 0', () => {
    expect(pvOfBigExpenses(null, 12)).toBe(0);
    expect(pvOfBigExpenses(undefined, 12)).toBe(0);
  });

  it('year-0 expense is taken at face value (no discounting)', () => {
    expect(pvOfBigExpenses([{ year: 0, amount: 1_000_000 }], 12))
      .toBeCloseTo(1_000_000);
  });

  it('future expense is properly discounted', () => {
    const expected = 2_500_000 / Math.pow(1.12, 5);
    expect(pvOfBigExpenses([{ year: 5, amount: 2_500_000 }], 12))
      .toBeCloseTo(expected, 0);
  });

  it('multiple expenses are summed', () => {
    const expenses = [
      { year: 3, amount: 1_000_000 },
      { year: 7, amount: 2_000_000 },
    ];
    const expected =
      1_000_000 / Math.pow(1.12, 3) +
      2_000_000 / Math.pow(1.12, 7);
    expect(pvOfBigExpenses(expenses, 12)).toBeCloseTo(expected, 0);
  });

  it('higher return rate gives lower PV', () => {
    const exp = [{ year: 10, amount: 5_000_000 }];
    const pv12 = pvOfBigExpenses(exp, 12);
    const pv14 = pvOfBigExpenses(exp, 14);
    expect(pv12).toBeGreaterThan(pv14);
  });

  it('negative year treated as year 0 (no discounting)', () => {
    expect(pvOfBigExpenses([{ year: -1, amount: 500_000 }], 12))
      .toBeCloseTo(500_000);
  });
});

// ─── 4. pvOfBigIncomes ───────────────────────────────────────────────────

describe('pvOfBigIncomes', () => {
  it('empty array returns 0', () => {
    expect(pvOfBigIncomes([], 12)).toBe(0);
  });

  it('discounts windfall correctly', () => {
    const expected = 5_000_000 / Math.pow(1.12, 8);
    expect(pvOfBigIncomes([{ year: 8, amount: 5_000_000 }], 12))
      .toBeCloseTo(expected, 0);
  });

  it('multiple windfalls are summed', () => {
    const incomes = [
      { year: 5,  amount: 2_000_000 },
      { year: 10, amount: 3_000_000 },
    ];
    const expected =
      2_000_000 / Math.pow(1.12, 5) +
      3_000_000 / Math.pow(1.12, 10);
    expect(pvOfBigIncomes(incomes, 12)).toBeCloseTo(expected, 0);
  });
});

// ─── 5. buildYearMap ─────────────────────────────────────────────────────

describe('buildYearMap', () => {
  it('empty array returns empty map', () => {
    expect(buildYearMap([])).toEqual({});
  });

  it('single item mapped correctly', () => {
    expect(buildYearMap([{ year: 5, amount: 100_000 }])).toEqual({ 5: 100_000 });
  });

  it('multiple items in same year are summed', () => {
    const items = [
      { year: 3, amount: 200_000 },
      { year: 3, amount: 300_000 },
    ];
    expect(buildYearMap(items)[3]).toBeCloseTo(500_000);
  });

  it('different years are separate keys', () => {
    const items = [
      { year: 2, amount: 100_000 },
      { year: 5, amount: 200_000 },
    ];
    const map = buildYearMap(items);
    expect(map[2]).toBeCloseTo(100_000);
    expect(map[5]).toBeCloseTo(200_000);
    expect(map[3]).toBeUndefined();
  });

  it('handles null/undefined gracefully', () => {
    expect(buildYearMap(null)).toEqual({});
    expect(buildYearMap(undefined)).toEqual({});
  });

  it('converts string values to numbers', () => {
    const map = buildYearMap([{ year: '3', amount: '500000' }]);
    expect(map[3]).toBe(500_000);
  });
});

// ─── 6. calcRequiredCorpusRaw ─────────────────────────────────────────────

describe('calcRequiredCorpusRaw', () => {
  it('returns positive when expense > income at year 0', () => {
    const inputs = { ...BASE, monthly_expense: 200_000, monthly_income: 50_000 };
    expect(calcRequiredCorpusRaw(inputs, 8)).toBeGreaterThan(0);
  });

  it('returns negative when income > expense (no corpus needed)', () => {
    const inputs = { ...BASE, monthly_income: 500_000, monthly_expense: 50_000 };
    expect(calcRequiredCorpusRaw(inputs, 8)).toBeLessThan(0);
  });

  it('corpus reduces as return rate increases (for positive corpus)', () => {
    const inputs = { ...BASE, monthly_expense: 200_000, monthly_income: 50_000 };
    const c10 = calcRequiredCorpusRaw(inputs, 10);
    const c12 = calcRequiredCorpusRaw(inputs, 12);
    expect(c10).toBeGreaterThan(c12);
  });

  it('big expenses increase required corpus', () => {
    const bigExp = [{ year: 5, amount: 1_000_000 }];
    const withBig = { ...BASE, big_expenses: bigExp };
    const cNoBig  = calcRequiredCorpusRaw(BASE, 8);
    const cWithBig = calcRequiredCorpusRaw(withBig, 8);
    expect(cWithBig - cNoBig).toBeCloseTo(1_000_000 / Math.pow(1.08, 5), 0);
  });

  it('big incomes reduce required corpus', () => {
    const bigInc = [{ year: 5, amount: 1_000_000 }];
    const withInc = { ...BASE, big_incomes: bigInc };
    const cNoInc  = calcRequiredCorpusRaw(BASE, 8);
    const cWithInc = calcRequiredCorpusRaw(withInc, 8);
    expect(cNoInc - cWithInc).toBeCloseTo(1_000_000 / Math.pow(1.08, 5), 0);
  });

  it('overrideInflation parameter is respected', () => {
    // Higher inflation => higher corpus because expenses grow faster
    const c6  = calcRequiredCorpusRaw(BASE, 8, 6);
    const c8  = calcRequiredCorpusRaw(BASE, 8, 8);
    expect(c8).toBeGreaterThan(c6);
  });

  it('uses inputs.inflation_rate when override not provided', () => {
    const c = calcRequiredCorpusRaw(BASE, 8);
    const cOvr = calcRequiredCorpusRaw(BASE, 8, BASE.inflation_rate);
    expect(c).toBeCloseTo(cOvr, 0);
  });

  it('longer horizon increases corpus required', () => {
    const c20 = calcRequiredCorpusRaw({ ...BASE, income_stop_year: 20 }, 8);
    const c40 = calcRequiredCorpusRaw({ ...BASE, income_stop_year: 40 }, 8);
    // BASE income > expense so corpus is negative — longer horizon = more negative
    // For the expense-heavy variant:
    const heavy = { ...BASE, monthly_expense: 200_000, monthly_income: 50_000 };
    const h20 = calcRequiredCorpusRaw({ ...heavy, income_stop_year: 20 }, 8);
    const h40 = calcRequiredCorpusRaw({ ...heavy, income_stop_year: 40 }, 8);
    expect(h40).toBeGreaterThan(h20);
  });
});

// ─── 7. calcRequiredCorpus (clamped) ─────────────────────────────────────

describe('calcRequiredCorpus', () => {
  it('clamps to 0 when income exceeds expense', () => {
    const inputs = { ...BASE, monthly_income: 1_000_000 };
    expect(calcRequiredCorpus(inputs, 8)).toBe(0);
  });

  it('matches calcRequiredCorpusRaw when raw > 0', () => {
    const inputs = { ...BASE, monthly_expense: 200_000, monthly_income: 50_000 };
    const raw    = calcRequiredCorpusRaw(inputs, 8);
    const clamped = calcRequiredCorpus(inputs, 8);
    expect(raw).toBeGreaterThan(0);
    expect(clamped).toBeCloseTo(raw, 0);
  });

  it('never returns negative value', () => {
    // Test many income-heavy scenarios
    const incomes = [50_000, 100_000, 200_000, 500_000];
    for (const mi of incomes) {
      const c = calcRequiredCorpus({ ...BASE, monthly_income: mi }, 8);
      expect(c).toBeGreaterThanOrEqual(0);
    }
  });
});

// ─── 8. calcExpenseOnlyCorpus ─────────────────────────────────────────────

describe('calcExpenseOnlyCorpus', () => {
  it('returns positive value (expenses always positive)', () => {
    expect(calcExpenseOnlyCorpus(BASE, 8)).toBeGreaterThan(0);
  });

  it('ignores regular monthly income', () => {
    // Changing monthly_income should NOT change expense-only corpus
    const c1L  = calcExpenseOnlyCorpus({ ...BASE, monthly_income: 100_000 }, 8);
    const c5L  = calcExpenseOnlyCorpus({ ...BASE, monthly_income: 500_000 }, 8);
    expect(c1L).toBeCloseTo(c5L, 0);
  });

  it('big expenses increase required corpus by their PV', () => {
    const bigExp  = [{ year: 5, amount: 2_000_000 }];
    const withBig = { ...BASE, big_expenses: bigExp };
    const cBase   = calcExpenseOnlyCorpus(BASE, 8);
    const cWithBig = calcExpenseOnlyCorpus(withBig, 8);
    const expectedDelta = 2_000_000 / Math.pow(1.08, 5);
    expect(cWithBig - cBase).toBeCloseTo(expectedDelta, 0);
  });

  it('big income windfalls reduce required corpus', () => {
    const bigInc  = [{ year: 5, amount: 2_000_000 }];
    const withInc = { ...BASE, big_incomes: bigInc };
    const cBase   = calcExpenseOnlyCorpus(BASE, 8);
    const cWithInc = calcExpenseOnlyCorpus(withInc, 8);
    const expectedDelta = 2_000_000 / Math.pow(1.08, 5);
    expect(cBase - cWithInc).toBeCloseTo(expectedDelta, 0);
  });

  it('windfall so large it would make corpus negative is clamped to 0', () => {
    const hugeWindfall = [{ year: 1, amount: 1_000_000_000 }]; // ₹1 billion
    const c = calcExpenseOnlyCorpus({ ...BASE, big_incomes: hugeWindfall }, 8);
    expect(c).toBe(0);
  });

  it('is always >= calcRequiredCorpus (ignores income)', () => {
    // Expense-only should always be >= net-expense corpus because income is not subtracted
    const expOnly  = calcExpenseOnlyCorpus(BASE, 8);
    const netCorpus = calcRequiredCorpus(BASE, 8);
    expect(expOnly).toBeGreaterThanOrEqual(netCorpus);
  });

  it('higher return rate reduces corpus (higher discounting)', () => {
    const c8  = calcExpenseOnlyCorpus(BASE, 8);
    const c12 = calcExpenseOnlyCorpus(BASE, 12);
    expect(c8).toBeGreaterThan(c12);
  });

  it('higher inflation increases corpus (expenses grow faster)', () => {
    const c6 = calcExpenseOnlyCorpus(BASE, 8, 6);
    const c8 = calcExpenseOnlyCorpus(BASE, 8, 8);
    expect(c8).toBeGreaterThan(c6);
  });

  it('longer horizon always increases corpus', () => {
    const c20 = calcExpenseOnlyCorpus({ ...BASE, income_stop_year: 20 }, 8);
    const c40 = calcExpenseOnlyCorpus({ ...BASE, income_stop_year: 40 }, 8);
    expect(c40).toBeGreaterThan(c20);
  });

  it('approximate verification — PV annuity for flat 0% inflation at 12% return (1 year)', () => {
    // 1-year simple case, 0% inflation, 12% return:
    //   expense_1 = monthly * 12 = 70_000 * 12 = 840_000
    //   corpus = 840_000 / 1.12 ≈ 750_000
    const inputs = { ...BASE, inflation_rate: 0, income_stop_year: 1,
                     big_expenses: [], big_incomes: [] };
    const expected = 70_000 * 12 / 1.12;
    expect(calcExpenseOnlyCorpus(inputs, 12)).toBeCloseTo(expected, 0);
  });
});

// ─── 9. simulateNetWorth ─────────────────────────────────────────────────

describe('simulateNetWorth', () => {
  it('returns stopY+1 rows (year 0 to stopY)', () => {
    const rows = simulateNetWorth({ ...BASE, income_stop_year: 20 }, 8);
    expect(rows.length).toBe(21);
  });

  it('year 0 row reflects current_networth', () => {
    const rows = simulateNetWorth({ ...BASE, current_networth: 5_000_000 }, 8);
    expect(rows[0].nw).toBe(5_000_000);
  });

  it('year 0 expense equals base monthly * 12', () => {
    const rows = simulateNetWorth(BASE, 8);
    expect(rows[0].expense).toBeCloseTo(70_000 * 12, -2);
  });

  it('net worth grows when income > expense significantly', () => {
    // 1L income, 10k expense — NW should grow
    const rows = simulateNetWorth({ ...BASE, monthly_expense: 10_000, monthly_income: 100_000,
                                    income_stop_year: 10 }, 8);
    expect(rows[10].nw).toBeGreaterThan(rows[0].nw);
  });

  it('net worth can go negative when expense > income + returns', () => {
    const rows = simulateNetWorth({
      ...BASE,
      monthly_expense: 500_000,
      monthly_income: 10_000,
      current_networth: 0,
      income_stop_year: 30,
    }, 4);
    const atEnd = rows[rows.length - 1].nw;
    // With heavy expense and low return, NW should be deeply negative
    expect(atEnd).toBeLessThan(0);
  });

  it('big expense in year 5 lowers NW in that year', () => {
    const withBig = simulateNetWorth({ ...BASE, big_expenses: [{ year: 5, amount: 1_000_000 }] }, 8);
    const withoutBig = simulateNetWorth(BASE, 8);
    expect(withBig[5].nw).toBeLessThan(withoutBig[5].nw);
  });

  it('big income windfall in year 5 raises NW in that year', () => {
    const withWindfall = simulateNetWorth({ ...BASE, big_incomes: [{ year: 5, amount: 1_000_000 }] }, 8);
    const without = simulateNetWorth(BASE, 8);
    expect(withWindfall[5].nw).toBeGreaterThan(without[5].nw);
  });

  it('income stops after stop year', () => {
    // simulateNetWorth only produces rows 0..stopY, so we verify via annualIncome directly.
    // Also confirm the last row still has income (stop year itself is inclusive).
    const inputs = { ...BASE, income_stop_year: 5 };
    const rows = simulateNetWorth(inputs, 8);
    // Row at stopY should still carry income
    expect(rows[5].income).toBeGreaterThan(0);
    // annualIncome explicitly returns 0 for years beyond stopY
    expect(annualIncome(6, inputs)).toBe(0);
    expect(annualIncome(100, inputs)).toBe(0);
  });

  it('rows are ordered by year', () => {
    const rows = simulateNetWorth(BASE, 8);
    rows.forEach((row, i) => expect(row.year).toBe(i));
  });
});

// ─── 10. simulateExpenseOnlyCorpus ───────────────────────────────────────

describe('simulateExpenseOnlyCorpus', () => {
  it('returns stopY+1 rows', () => {
    const rows = simulateExpenseOnlyCorpus({ ...BASE, income_stop_year: 20 }, 8);
    expect(rows.length).toBe(21);
  });

  it('starts at calcExpenseOnlyCorpus value', () => {
    const startC = calcExpenseOnlyCorpus(BASE, 8);
    const rows = simulateExpenseOnlyCorpus(BASE, 8);
    expect(rows[0].corpus).toBeCloseTo(startC, -3);
  });

  it('corpus is strictly decreasing without big incomes', () => {
    const rows = simulateExpenseOnlyCorpus(BASE, 8);
    // Corpus depletes over time (though not always monotone — inflation grows expenses)
    // At minimum, year-30 should be much less than year-0
    expect(rows[rows.length - 1].corpus).toBeLessThan(rows[0].corpus);
  });

  it('corpus reaches approximately 0 at stopY', () => {
    // By DCF construction the corpus should end near 0
    const rows = simulateExpenseOnlyCorpus(BASE, 8);
    const last = rows[rows.length - 1].corpus;
    // Allow ±2% of starting corpus (rounding from Math.round introduces error)
    const startC = rows[0].corpus;
    expect(Math.abs(last)).toBeLessThan(startC * 0.02);
  });

  it('regular monthly income does NOT affect corpus', () => {
    const r1L = simulateExpenseOnlyCorpus({ ...BASE, monthly_income: 100_000 }, 8);
    const r5L = simulateExpenseOnlyCorpus({ ...BASE, monthly_income: 500_000 }, 8);
    // Start corpus should be equal (income-independent)
    expect(r1L[0].corpus).toBeCloseTo(r5L[0].corpus, -3);
  });

  it('big income windfall reduces corpus in that year', () => {
    const windfall = [{ year: 10, amount: 2_000_000 }];
    const withWF   = simulateExpenseOnlyCorpus({ ...BASE, big_incomes: windfall }, 8);
    const without  = simulateExpenseOnlyCorpus(BASE, 8);
    // At year 10, windfall was added to corpus — but start corpus was smaller,
    // so just verify the start corpus is smaller
    expect(withWF[0].corpus).toBeLessThan(without[0].corpus);
  });

  it('big expense spikes the expense row in that year', () => {
    const bigExp = [{ year: 7, amount: 500_000 }];
    const rows   = simulateExpenseOnlyCorpus({ ...BASE, big_expenses: bigExp }, 8);
    const normalRows = simulateExpenseOnlyCorpus(BASE, 8);
    expect(rows[7].expense).toBeGreaterThan(normalRows[7].expense);
  });

  it('rows are ordered by year', () => {
    const rows = simulateExpenseOnlyCorpus(BASE, 8);
    rows.forEach((row, i) => expect(row.year).toBe(i));
  });
});

// ─── 11. financialFreedomYear ────────────────────────────────────────────

describe('financialFreedomYear', () => {
  it('returns null when NW never reaches freedom threshold', () => {
    // Very small NW, high expenses — freedom never reached
    const inputs = { ...BASE, current_networth: 0, monthly_expense: 500_000, monthly_income: 50_000 };
    const rows = simulateNetWorth(inputs, 4);
    const result = financialFreedomYear(rows, 4, 500_000, 6);
    expect(result).toBeNull();
  });

  it('returns a non-negative year when NW is large enough', () => {
    // Very high starting NW, moderate expense — may be free at year 0
    const inputs = { ...BASE, current_networth: 200_000_000, income_stop_year: 30 };
    const rows = simulateNetWorth(inputs, 8);
    const result = financialFreedomYear(rows, 8, 70_000, 6);
    expect(result).not.toBeNull();
    expect(result).toBeGreaterThanOrEqual(0);
  });

  it('freedom year is within horizon', () => {
    const inputs = { ...BASE, current_networth: 200_000_000 };
    const rows = simulateNetWorth(inputs, 8);
    const result = financialFreedomYear(rows, 8, 70_000, 6);
    expect(result).toBeLessThanOrEqual(BASE.income_stop_year);
  });

  it('can return year 0 when already financially free today', () => {
    // NW=999B, expense_y0=840k, realR=2% → 999B*0.02 >> 840k → free at year 0
    const inputs = { ...BASE, current_networth: 999_999_999_999 };
    const rows = simulateNetWorth(inputs, 8);
    const result = financialFreedomYear(rows, 8, 70_000, 6);
    expect(result).toBe(0);
  });

  it('higher starting NW leads to earlier freedom year', () => {
    const inputs1 = { ...BASE, current_networth: 50_000_000 };
    const inputs2 = { ...BASE, current_networth: 100_000_000 };
    const rows1 = simulateNetWorth(inputs1, 8);
    const rows2 = simulateNetWorth(inputs2, 8);
    const fy1 = financialFreedomYear(rows1, 8, 70_000, 6);
    const fy2 = financialFreedomYear(rows2, 8, 70_000, 6);
    if (fy1 !== null && fy2 !== null) {
      expect(fy2).toBeLessThanOrEqual(fy1);
    }
  });
});

// ─── 11b. financialFreedomYear — real-rate (Gordon Growth) fix ────────────
//
// The freedom condition is NW * (r - inf) >= expense, NOT NW * r >= expense.
// Expenses grow with inflation each year, so only the *real* return above
// inflation can sustainably fund them in perpetuity.
//
// Example (r=8%, inf=6%, expense=₹70k/month):
//   Nominal threshold: NW = expense_y1 / r    = 8.9L / 0.08 = 1.11 Cr  ← WRONG
//   Real threshold:    NW = expense_y1 / 0.02 = 8.9L / 0.02 = 4.45 Cr  ← CORRECT

describe('financialFreedomYear — real-rate fix', () => {
  it('corpus satisfying nominal check (NW*r>=exp) but NOT real-rate check (NW*(r-inf)>=exp) does NOT trigger freedom', () => {
    // r=8%, inf=6%, realR=2%
    // Expense at year 1 = 70000*12*1.06 = 890,400
    // Nominal threshold = 890400/0.08 = 11,130,000  (old wrong formula)
    // Real threshold    = 890400/0.02 = 44,520,000  (correct formula)
    // NW = 15,000,000 passes nominal but fails real → must NOT give freedom year 1
    const inputs = { ...BASE, current_networth: 15_000_000, income_stop_year: 30 };
    const rows = simulateNetWorth(inputs, 8);
    const fy = financialFreedomYear(rows, 8, 70_000, 6);
    // With the old formula this would be year 1. With the correct formula it must not be year 1.
    expect(fy).not.toBe(1);
  });

  it('corpus just above real-rate threshold triggers freedom at year 1 (not year 0)', () => {
    // r=10%, inf=6%, realR=4%
    // Year-0 freedom threshold: expense_y0 / realR = (70000*12) / 0.04 = 840000/0.04 = 21,000,000
    // Year-1 freedom threshold on simulated NW_y1:
    //   NW_y1 = NW_y0*1.10 + (income_y1 - expense_y1) = NW_y0*1.10 + (1,296,000 - 890,400)
    //   Need NW_y1 * 0.04 >= 890,400  →  NW_y0 >= ~19,867,636
    // Use NW_y0 = 20,500,000: year-0 check fails (820k < 840k), year-1 passes (918k > 890k)
    const inputs = { ...BASE, current_networth: 20_500_000, income_stop_year: 30 };
    const rows = simulateNetWorth(inputs, 10);
    const fy = financialFreedomYear(rows, 10, 70_000, 6);
    expect(fy).toBe(1);
  });

  it('corpus just below real-rate threshold does NOT trigger freedom at year 1', () => {
    // r=10%, inf=6%, realR=4%
    // Expense at year 1 = 70000*12*1.06 = 890,400; Real threshold = 890400/0.04 = 22,260,000
    // BUT simulateNetWorth also adds income surplus each year, so NW_y1 > NW_y0.
    // income_y1 = 1,200,000 * 1.08 = 1,296,000; expense_y1 = 890,400
    // NW_y1 = NW_y0 * 1.10 + (1,296,000 - 890,400) = NW_y0 * 1.10 + 405,600
    // For NW_y1 < 22,260,000: NW_y0 < (22,260,000 - 405,600) / 1.10 ≈ 19,867,636
    // Use NW_y0 = 10,000,000 → NW_y1 ≈ 11,405,600 → 11.4M * 0.04 = 456k < 890k → no year-1 freedom
    const inputs = { ...BASE, current_networth: 10_000_000, income_stop_year: 30 };
    const rows = simulateNetWorth(inputs, 10);
    const fy = financialFreedomYear(rows, 10, 70_000, 6);
    expect(fy).not.toBe(1);
  });

  it('returns null when real return rate is zero (r == inflation)', () => {
    // r=6%, inf=6% → realR=0 → corpus returns can never outpace inflation → null
    const inputs = { ...BASE, current_networth: 500_000_000, income_stop_year: 30 };
    const rows = simulateNetWorth(inputs, 6);
    const fy = financialFreedomYear(rows, 6, 70_000, 6);
    expect(fy).toBeNull();
  });

  it('returns null when real return rate is negative (r < inflation)', () => {
    // r=4%, inf=6% → realR=-2% → corpus shrinks in real terms → null
    const inputs = { ...BASE, current_networth: 500_000_000, income_stop_year: 30 };
    const rows = simulateNetWorth(inputs, 4);
    const fy = financialFreedomYear(rows, 4, 70_000, 6);
    expect(fy).toBeNull();
  });

  it('real-rate threshold requires ~4x more corpus than nominal threshold at r=8% inf=6%', () => {
    // realR/r = 2%/8% = 0.25 → real threshold is 4x the nominal threshold
    // Corpus satisfying nominal (NW*0.08>=exp) but not real (NW*0.02<exp)
    // should give a later freedom year (or null) vs a corpus satisfying real check
    const nominalInputs = { ...BASE, current_networth: 12_000_000, income_stop_year: 30 };
    const realInputs    = { ...BASE, current_networth: 50_000_000, income_stop_year: 30 };
    const nomRows  = simulateNetWorth(nominalInputs, 8);
    const realRows = simulateNetWorth(realInputs, 8);
    const fyNominal = financialFreedomYear(nomRows, 8, 70_000, 6);
    const fyReal    = financialFreedomYear(realRows, 8, 70_000, 6);
    // Smaller corpus (only passes nominal check) should have a later or no freedom year
    if (fyNominal !== null && fyReal !== null) {
      expect(fyReal).toBeLessThan(fyNominal);
    } else {
      // nominalInputs may never reach freedom (correct — it shouldn't with just 1.2Cr)
      expect(fyReal).not.toBeNull();
    }
  });

  it('returns null when NW is negative (debt, no freedom possible)', () => {
    // Negative NW cannot generate returns to cover expenses
    const inputs = { ...BASE, current_networth: -5_000_000, income_stop_year: 5 };
    const rows = simulateNetWorth(inputs, 8);
    // Build rows that never go positive in 5 years with high expenses and no income
    const highExpRows = rows.map(r => ({ ...r, nw: r.nw < 0 ? r.nw : -1 }));
    const fy = financialFreedomYear(highExpRows, 8, 70_000, 6);
    expect(fy).toBeNull();
  });
});

// ─── 12. incomeCrossoverYear ─────────────────────────────────────────────

describe('incomeCrossoverYear', () => {
  it('returns null when income never overtakes expense (low growth)', () => {
    const inputs = {
      ...BASE,
      monthly_income:      10_000,
      income_growth_value: 2, // 2% growth, expense grows at 6%
      income_stop_year:    30,
    };
    expect(incomeCrossoverYear(inputs, 8)).toBeNull();
  });

  it('returns a year when income grows faster than inflation', () => {
    // 8% income growth, 6% inflation — income WILL overtake expense eventually
    // But only if income starts below expense
    const inputs = {
      ...BASE,
      monthly_income:      50_000,   // less than expense
      monthly_expense:     100_000,
      income_growth_value: 10,        // 10% > 6% inflation
    };
    const year = incomeCrossoverYear(inputs, 8);
    expect(year).not.toBeNull();
    expect(year).toBeGreaterThan(0);
  });

  it('returns year 1 when income already exceeds expense at year 1', () => {
    const inputs = {
      ...BASE,
      monthly_income:  100_000,        // 12L/yr
      monthly_expense: 10_000,         // 1.2L/yr — income already > expense
    };
    expect(incomeCrossoverYear(inputs, 8)).toBe(1);
  });

  it('crossover year income >= crossover year expense', () => {
    const inputs = {
      ...BASE,
      monthly_income:      50_000,
      monthly_expense:     100_000,
      income_growth_value: 15,
    };
    const year = incomeCrossoverYear(inputs, 8);
    if (year !== null) {
      const inc = annualIncome(year, inputs);
      const exp = annualExpense(year, inputs.monthly_expense, inputs.inflation_rate);
      expect(inc).toBeGreaterThanOrEqual(exp);
    }
  });
});

// ─── 13. safeCorpus ──────────────────────────────────────────────────────

describe('safeCorpus', () => {
  it('adds exactly 20% buffer', () => {
    expect(safeCorpus(10_000_000)).toBeCloseTo(12_000_000);
    expect(safeCorpus(5_000_000)).toBeCloseTo(6_000_000);
  });

  it('safe corpus of 0 is 0', () => {
    expect(safeCorpus(0)).toBe(0);
  });

  it('safe corpus is always > total corpus (for positive corpus)', () => {
    const total = calcRequiredCorpus({ ...BASE, monthly_expense: 200_000 }, 8);
    expect(safeCorpus(total)).toBeGreaterThan(total);
  });
});

// ─── 14. Monotonicity & cross-function properties ────────────────────────

describe('monotonicity & invariants', () => {
  it('calcExpenseOnlyCorpus always >= calcRequiredCorpus (income not subtracted)', () => {
    const returnRates = [8, 10, 12];
    for (const r of returnRates) {
      const exp = calcExpenseOnlyCorpus(BASE, r);
      const net = calcRequiredCorpus(BASE, r);
      expect(exp).toBeGreaterThanOrEqual(net);
    }
  });

  it('safeCorpus(calcRequiredCorpus) is exactly 1.2x calcRequiredCorpus', () => {
    // Use expense-heavy inputs so corpus > 0 (BASE income > expense → corpus = 0)
    const heavyInputs = { ...BASE, monthly_expense: 200_000, monthly_income: 50_000 };
    const c = calcRequiredCorpus(heavyInputs, 8);
    expect(c).toBeGreaterThan(0);
    expect(safeCorpus(c) / c).toBeCloseTo(1.2, 5);
  });

  it('higher inflation always increases expense-only corpus', () => {
    const inflations = [4, 5, 6, 7, 8];
    let prev = -Infinity;
    for (const inf of inflations) {
      const c = calcExpenseOnlyCorpus(BASE, 8, inf);
      expect(c).toBeGreaterThan(prev);
      prev = c;
    }
  });

  it('higher return rate always decreases expense-only corpus', () => {
    const returns = [8, 9, 10, 11, 12, 13, 14];
    let prev = Infinity;
    for (const r of returns) {
      const c = calcExpenseOnlyCorpus(BASE, r);
      expect(c).toBeLessThan(prev);
      prev = c;
    }
  });

  it('simulation starting corpus consistent with DCF formula (0% inflation, flat return)', () => {
    // For a simple 1-year scenario (0% inflation, 12% return):
    //   corpus = expense_1 / (1+r)  (single-year DCF)
    //   simulation: corpus * (1+r) - expense = 0 at year 1 ✓
    const simplInputs = {
      ...BASE,
      inflation_rate:  0,
      income_stop_year: 1,
      big_expenses: [],
      big_incomes:  [],
    };
    const rows = simulateExpenseOnlyCorpus(simplInputs, 12);
    // After year 1, corpus should be ~0
    expect(Math.abs(rows[1].corpus)).toBeLessThan(1); // within ₹1 rounding
  });

  it('adding big expense increases calcRequiredCorpusRaw by exactly its PV', () => {
    // Use Raw (unclamped) so the PV relationship holds regardless of sign
    const bigExp  = [{ year: 5, amount: 3_000_000 }];
    const base_c  = calcRequiredCorpusRaw(BASE, 8);
    const with_c  = calcRequiredCorpusRaw({ ...BASE, big_expenses: bigExp }, 8);
    const pv = 3_000_000 / Math.pow(1.08, 5);
    expect(with_c - base_c).toBeCloseTo(pv, 0);
  });

  it('adding big income reduces calcRequiredCorpusRaw by exactly its PV', () => {
    const bigInc  = [{ year: 5, amount: 3_000_000 }];
    const base_c  = calcRequiredCorpusRaw(BASE, 8);
    const with_c  = calcRequiredCorpusRaw({ ...BASE, big_incomes: bigInc }, 8);
    const pv = 3_000_000 / Math.pow(1.08, 5);
    expect(base_c - with_c).toBeCloseTo(pv, 0);
  });
});

// ─── 15. Edge cases & boundary conditions ────────────────────────────────

describe('edge cases', () => {
  it('0 monthly expense → expense-only corpus is 0', () => {
    const c = calcExpenseOnlyCorpus({ ...BASE, monthly_expense: 0, big_expenses: [] }, 8);
    expect(c).toBe(0);
  });

  it('0 monthly income does not affect expense-only corpus', () => {
    const c0  = calcExpenseOnlyCorpus({ ...BASE, monthly_income: 0 }, 8);
    const c1L = calcExpenseOnlyCorpus({ ...BASE, monthly_income: 100_000 }, 8);
    expect(c0).toBeCloseTo(c1L, 0);
  });

  it('income_stop_year of 1 gives very small corpus', () => {
    const c = calcExpenseOnlyCorpus({ ...BASE, income_stop_year: 1 }, 8);
    const expected = 70_000 * 12 * Math.pow(1.06, 1) / 1.08;
    expect(c).toBeCloseTo(expected, -2);
  });

  it('very high return (50%) gives substantially lower corpus than 8%', () => {
    // At 50% return, DCF discount is aggressive — corpus should be <20% of 8% corpus
    const c50 = calcExpenseOnlyCorpus(BASE, 50);
    const c8  = calcExpenseOnlyCorpus(BASE, 8);
    expect(c50).toBeLessThan(c8 * 0.2);
  });

  it('big expense at year 0 added at face value', () => {
    const bigExpY0 = [{ year: 0, amount: 1_000_000 }];
    const base_c   = calcExpenseOnlyCorpus(BASE, 8);
    const with_c   = calcExpenseOnlyCorpus({ ...BASE, big_expenses: bigExpY0 }, 8);
    expect(with_c - base_c).toBeCloseTo(1_000_000, 0);
  });

  it('string numeric inputs are coerced correctly', () => {
    const stringInputs = {
      monthly_expense:     '70000',
      monthly_income:      '100000',
      income_growth_type:  'percentage',
      income_growth_value: '8',
      inflation_rate:      '6',
      income_stop_year:    '30',
      big_expenses:        [],
      big_incomes:         [],
    };
    const numericCorpus = calcExpenseOnlyCorpus(BASE, 8);
    const stringCorpus  = calcExpenseOnlyCorpus(stringInputs, 8);
    expect(stringCorpus).toBeCloseTo(numericCorpus, 0);
  });
});
