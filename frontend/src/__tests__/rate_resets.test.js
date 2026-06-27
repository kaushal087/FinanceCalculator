/**
 * Targeted tests for the three new rate-change events:
 *   1. Salary Growth Resets
 *   2. Return Rate Resets
 *   3. Inflation Rate Resets
 *
 * Each test verifies the math manually (hand-computed expected values).
 */
import { describe, it, expect } from 'vitest';
import {
  annualIncomeWithResets,
  annualExpenseWithResets,
  annualExpense,
  annualIncome,
  getSalaryGrowthAtYear,
  getReturnRateAtYear,
  getInflationRateAtYear,
  compoundFactorWithResets,
  cumulativeDiscountFactor,
  pvOfBigExpenses,
  pvOfBigIncomes,
  calcRequiredCorpusRaw,
  calcRequiredCorpus,
  calcExpenseOnlyCorpus,
  simulateNetWorth,
  simulateExpenseOnlyCorpus,
  financialFreedomYear,
  incomeCrossoverYear,
  annualEmiAtYear,
} from '../utils/calc';

// ═══════════════════════════════════════════════════════════════════════════
// 1. SALARY GROWTH RESETS
// ═══════════════════════════════════════════════════════════════════════════

describe('getSalaryGrowthAtYear', () => {
  it('returns base rate when no resets', () => {
    expect(getSalaryGrowthAtYear(5, 8, [])).toBe(8);
    expect(getSalaryGrowthAtYear(5, 8, null)).toBe(8);
    expect(getSalaryGrowthAtYear(5, 8, undefined)).toBe(8);
  });

  it('returns reset value when year >= reset year', () => {
    const resets = [{ year: 3, growth_value: 12 }];
    expect(getSalaryGrowthAtYear(3, 8, resets)).toBe(12);
    expect(getSalaryGrowthAtYear(5, 8, resets)).toBe(12);
  });

  it('returns base rate when year < reset year', () => {
    const resets = [{ year: 3, growth_value: 12 }];
    expect(getSalaryGrowthAtYear(2, 8, resets)).toBe(8);
  });

  it('picks latest reset when multiple apply', () => {
    const resets = [
      { year: 3, growth_value: 12 },
      { year: 7, growth_value: 4 },
    ];
    expect(getSalaryGrowthAtYear(5, 8, resets)).toBe(12);
    expect(getSalaryGrowthAtYear(7, 8, resets)).toBe(4);
    expect(getSalaryGrowthAtYear(10, 8, resets)).toBe(4);
  });
});

describe('annualIncomeWithResets — salary growth resets (percentage)', () => {
  const baseInputs = {
    monthly_income: 100000,
    income_growth_type: 'percentage',
    income_growth_value: 5,
    income_stop_year: 45,
    salary_growth_resets: [],
  };

  it('without resets matches annualIncome', () => {
    for (const y of [0, 1, 5, 10]) {
      expect(annualIncomeWithResets(y, baseInputs, [])).toBeCloseTo(
        annualIncome(y, baseInputs), 0,
      );
    }
  });

  it('salary growth change at year 3 from 5% to 10%', () => {
    const inputs = {
      ...baseInputs,
      salary_growth_resets: [{ year: 3, growth_value: 10 }],
    };

    // Year 2: still 5% growth → base * 1.05^2
    const y2 = 100000 * 12 * Math.pow(1.05, 2);
    expect(annualIncomeWithResets(2, inputs, [])).toBeCloseTo(y2, 0);

    // Year 3: the reset takes effect AT year 3 — year 3 uses 10% growth
    // Years 1,2 use 5%, year 3 uses 10%
    const y3 = 100000 * 12 * Math.pow(1.05, 2) * 1.10;
    expect(annualIncomeWithResets(3, inputs, [])).toBeCloseTo(y3, 0);

    // Year 5: years 1-2 at 5%, years 3-5 at 10%
    const y5 = 100000 * 12 * Math.pow(1.05, 2) * Math.pow(1.10, 3);
    expect(annualIncomeWithResets(5, inputs, [])).toBeCloseTo(y5, 0);
  });

  it('multiple salary growth resets', () => {
    const inputs = {
      ...baseInputs,
      salary_growth_resets: [
        { year: 3, growth_value: 10 },
        { year: 7, growth_value: 3 },
      ],
    };

    // Year 5: years 1-2 at 5%, years 3-5 at 10%
    const y5 = 100000 * 12 * Math.pow(1.05, 2) * Math.pow(1.10, 3);
    expect(annualIncomeWithResets(5, inputs, [])).toBeCloseTo(y5, 0);

    // Year 10: years 1-2 at 5%, years 3-6 at 10%, years 7-10 at 3%
    const y10 = 100000 * 12 * Math.pow(1.05, 2) * Math.pow(1.10, 4) * Math.pow(1.03, 4);
    expect(annualIncomeWithResets(10, inputs, [])).toBeCloseTo(y10, 0);
  });

  it('salary growth reset combined with income reset', () => {
    const inputs = {
      ...baseInputs,
      salary_growth_resets: [{ year: 3, growth_value: 10 }],
    };
    // Income resets to 80000 at year 5
    const incomeResets = [{ year: 5, monthly_income: 80000 }];

    // Year 7: base=80000 from year 5, growth at 10% for years 6-7
    const y7 = 80000 * 12 * Math.pow(1.10, 2);
    expect(annualIncomeWithResets(7, inputs, incomeResets)).toBeCloseTo(y7, 0);
  });
});

describe('annualIncomeWithResets — salary growth resets (absolute)', () => {
  const baseInputs = {
    monthly_income: 100000,
    income_growth_type: 'absolute',
    income_growth_value: 5000, // ₹5000/month increase per year
    income_stop_year: 45,
    salary_growth_resets: [],
  };

  it('salary growth change from ₹5000 to ₹10000 at year 3', () => {
    const inputs = {
      ...baseInputs,
      salary_growth_resets: [{ year: 3, growth_value: 10000 }],
    };

    // Year 2: base + 5000*2 = 100000 + 10000 = 110000/mo
    expect(annualIncomeWithResets(2, inputs, [])).toBeCloseTo(110000 * 12, 0);

    // Year 3: year 3 uses 10000 growth
    // Growth = 5000 + 5000 + 10000 = 20000/mo total growth
    expect(annualIncomeWithResets(3, inputs, [])).toBeCloseTo(120000 * 12, 0);

    // Year 5: growth = 5000 + 5000 + 10000 + 10000 + 10000 = 40000
    expect(annualIncomeWithResets(5, inputs, [])).toBeCloseTo(140000 * 12, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 2. INFLATION RATE RESETS
// ═══════════════════════════════════════════════════════════════════════════

describe('getInflationRateAtYear', () => {
  it('returns base rate when no resets', () => {
    expect(getInflationRateAtYear(5, 6, [])).toBe(6);
  });

  it('returns reset value when applicable', () => {
    const resets = [{ year: 3, inflation_rate: 4 }];
    expect(getInflationRateAtYear(5, 6, resets)).toBe(4);
    expect(getInflationRateAtYear(2, 6, resets)).toBe(6);
  });
});

describe('annualExpenseWithResets — inflation rate resets', () => {
  it('without inflation resets matches old behavior', () => {
    // No inflation resets, no expense resets — should equal annualExpense
    for (const y of [0, 1, 5, 10]) {
      expect(annualExpenseWithResets(y, 70000, 6, [])).toBeCloseTo(
        annualExpense(y, 70000, 6), 0,
      );
    }
  });

  it('inflation change at year 3 from 6% to 4%', () => {
    const inflResets = [{ year: 3, inflation_rate: 4 }];

    // Year 2: still 6% → 70000*12 * 1.06^2
    expect(annualExpenseWithResets(2, 70000, 6, [], inflResets)).toBeCloseTo(
      70000 * 12 * Math.pow(1.06, 2), 0,
    );

    // Year 3: inflation rate changes to 4% AT year 3
    // Years 1-2: 6%, Year 3: 4%
    const y3 = 70000 * 12 * Math.pow(1.06, 2) * 1.04;
    expect(annualExpenseWithResets(3, 70000, 6, [], inflResets)).toBeCloseTo(y3, 0);

    // Year 5: years 1-2 at 6%, years 3-5 at 4%
    const y5 = 70000 * 12 * Math.pow(1.06, 2) * Math.pow(1.04, 3);
    expect(annualExpenseWithResets(5, 70000, 6, [], inflResets)).toBeCloseTo(y5, 0);
  });

  it('inflation reset combined with expense reset', () => {
    const expResets = [{ year: 5, monthly_expense: 50000 }];
    const inflResets = [{ year: 3, inflation_rate: 4 }];

    // Year 7: expense reset at year 5 sets base to 50000
    // From year 5 to year 7: years 6-7 use 4% inflation
    // → 50000 * 12 * (1.04)^2
    const y7 = 50000 * 12 * Math.pow(1.04, 2);
    expect(annualExpenseWithResets(7, 70000, 6, expResets, inflResets)).toBeCloseTo(y7, 0);
  });

  it('multiple inflation resets', () => {
    const inflResets = [
      { year: 3, inflation_rate: 4 },
      { year: 7, inflation_rate: 8 },
    ];

    // Year 5: years 1-2 at 6%, years 3-5 at 4%
    const y5 = 70000 * 12 * Math.pow(1.06, 2) * Math.pow(1.04, 3);
    expect(annualExpenseWithResets(5, 70000, 6, [], inflResets)).toBeCloseTo(y5, 0);

    // Year 10: years 1-2 at 6%, years 3-6 at 4%, years 7-10 at 8%
    const y10 = 70000 * 12 * Math.pow(1.06, 2) * Math.pow(1.04, 4) * Math.pow(1.08, 4);
    expect(annualExpenseWithResets(10, 70000, 6, [], inflResets)).toBeCloseTo(y10, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 3. RETURN RATE RESETS
// ═══════════════════════════════════════════════════════════════════════════

describe('getReturnRateAtYear', () => {
  it('returns base rate when no resets', () => {
    expect(getReturnRateAtYear(5, 12, [])).toBe(12);
  });

  it('returns reset value when applicable', () => {
    const resets = [{ year: 5, return_rate: 8 }];
    expect(getReturnRateAtYear(5, 12, resets)).toBe(8);
    expect(getReturnRateAtYear(3, 12, resets)).toBe(12);
  });
});

describe('cumulativeDiscountFactor', () => {
  it('without resets equals (1+r)^y', () => {
    expect(cumulativeDiscountFactor(5, 12, [])).toBeCloseTo(Math.pow(1.12, 5), 6);
  });

  it('with return rate change at year 3 from 12% to 8%', () => {
    const resets = [{ year: 3, return_rate: 8 }];
    // Years 1-2 at 12%, years 3-5 at 8%
    const expected = Math.pow(1.12, 2) * Math.pow(1.08, 3);
    expect(cumulativeDiscountFactor(5, 12, resets)).toBeCloseTo(expected, 6);
  });
});

describe('pvOfBigExpenses — return rate resets', () => {
  it('without resets matches (1+r)^y discounting', () => {
    const bigExp = [{ year: 5, amount: 1000000 }];
    const pv = pvOfBigExpenses(bigExp, 12, []);
    expect(pv).toBeCloseTo(1000000 / Math.pow(1.12, 5), 0);
  });

  it('with return rate reset at year 3', () => {
    const bigExp = [{ year: 5, amount: 1000000 }];
    const resets = [{ year: 3, return_rate: 8 }];
    // Discount factor: 1.12^2 * 1.08^3
    const disc = Math.pow(1.12, 2) * Math.pow(1.08, 3);
    expect(pvOfBigExpenses(bigExp, 12, resets)).toBeCloseTo(1000000 / disc, 0);
  });

  it('big expense at year 0 is at face value regardless of resets', () => {
    const bigExp = [{ year: 0, amount: 500000 }];
    expect(pvOfBigExpenses(bigExp, 12, [{ year: 1, return_rate: 8 }])).toBe(500000);
  });
});

describe('pvOfBigIncomes — return rate resets', () => {
  it('with return rate reset at year 3', () => {
    const bigInc = [{ year: 5, amount: 2000000 }];
    const resets = [{ year: 3, return_rate: 8 }];
    const disc = Math.pow(1.12, 2) * Math.pow(1.08, 3);
    expect(pvOfBigIncomes(bigInc, 12, resets)).toBeCloseTo(2000000 / disc, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 4. compoundFactorWithResets — shared helper
// ═══════════════════════════════════════════════════════════════════════════

describe('compoundFactorWithResets', () => {
  it('without resets: (1+rate)^n', () => {
    // From year 0 to year 5 at 8%
    expect(compoundFactorWithResets(0, 5, 8, [], 'value')).toBeCloseTo(Math.pow(1.08, 5), 6);
  });

  it('from non-zero startYear', () => {
    // From year 3 to year 7 at 6% → (1.06)^4
    expect(compoundFactorWithResets(3, 7, 6, [], 'value')).toBeCloseTo(Math.pow(1.06, 4), 6);
  });

  it('rate change mid-range', () => {
    // Rate starts at 6%, changes to 10% at year 3
    // From year 0 to year 5: years 1-2 at 6%, years 3-5 at 10%
    const resets = [{ year: 3, value: 10 }];
    const expected = Math.pow(1.06, 2) * Math.pow(1.10, 3);
    expect(compoundFactorWithResets(0, 5, 6, resets, 'value')).toBeCloseTo(expected, 6);
  });

  it('startYear == endYear returns 1', () => {
    expect(compoundFactorWithResets(5, 5, 8, [], 'value')).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 5. INTEGRATION — corpus calculation with all three resets
// ═══════════════════════════════════════════════════════════════════════════

describe('calcRequiredCorpus with rate resets', () => {
  const baseInputs = {
    monthly_expense: 70000,
    monthly_income: 100000,
    income_growth_type: 'percentage',
    income_growth_value: 5,
    inflation_rate: 6,
    return_rate: 12,
    income_stop_year: 10,
    current_networth: 0,
    big_expenses: [],
    big_incomes: [],
    expense_resets: [],
    income_resets: [],
    salary_growth_resets: [],
    return_rate_resets: [],
    inflation_rate_resets: [],
    emis: [],
  };

  it('without any resets matches old calculation', () => {
    const corpus = calcRequiredCorpus(baseInputs, 12);
    // Manually compute DCF
    let expected = 0;
    for (let y = 1; y <= 10; y++) {
      const exp = 70000 * 12 * Math.pow(1.06, y);
      const inc = 100000 * 12 * Math.pow(1.05, y);
      expected += (exp - inc) / Math.pow(1.12, y);
    }
    expected = Math.max(expected, 0);
    expect(corpus).toBeCloseTo(expected, 0);
  });

  it('lower return rate from year 5 increases required corpus', () => {
    // Use higher expense / longer horizon so corpus is positive
    const highExpInputs = { ...baseInputs, monthly_expense: 120000, income_stop_year: 30 };
    const withReset = {
      ...highExpInputs,
      return_rate_resets: [{ year: 5, return_rate: 8 }],
    };
    const corpusBase = calcRequiredCorpus(highExpInputs, 12);
    const corpusReset = calcRequiredCorpus(withReset, 12);
    // Lower return → less discounting → higher corpus needed
    expect(corpusBase).toBeGreaterThan(0);
    expect(corpusReset).toBeGreaterThan(corpusBase);
  });

  it('higher inflation from year 5 increases required corpus', () => {
    const highExpInputs = { ...baseInputs, monthly_expense: 120000, income_stop_year: 30 };
    const withReset = {
      ...highExpInputs,
      inflation_rate_resets: [{ year: 5, inflation_rate: 10 }],
    };
    const corpusBase = calcRequiredCorpus(highExpInputs, 12);
    const corpusReset = calcRequiredCorpus(withReset, 12);
    // Higher inflation → higher expenses → higher corpus
    expect(corpusBase).toBeGreaterThan(0);
    expect(corpusReset).toBeGreaterThan(corpusBase);
  });

  it('higher salary growth from year 5 decreases required corpus', () => {
    const highExpInputs = { ...baseInputs, monthly_expense: 120000, income_stop_year: 30 };
    const withReset = {
      ...highExpInputs,
      salary_growth_resets: [{ year: 5, growth_value: 15 }],
    };
    const corpusBase = calcRequiredCorpus(highExpInputs, 12);
    const corpusReset = calcRequiredCorpus(withReset, 12);
    // Higher income growth → more income → lower corpus needed
    expect(corpusBase).toBeGreaterThan(0);
    expect(corpusReset).toBeLessThan(corpusBase);
  });

  it('corpus with return rate reset matches manual DCF', () => {
    const inputs = {
      ...baseInputs,
      return_rate_resets: [{ year: 5, return_rate: 8 }],
    };
    // Manual DCF: years 1-4 discounted at 12%, years 5-10 discounted at 8% compounded
    let expected = 0;
    for (let y = 1; y <= 10; y++) {
      const exp = 70000 * 12 * Math.pow(1.06, y);
      const inc = 100000 * 12 * Math.pow(1.05, y);
      // Discount factor: product of (1 + rate_at_yr) for yr=1..y
      let disc = 1;
      for (let yr = 1; yr <= y; yr++) {
        disc *= yr < 5 ? 1.12 : 1.08;
      }
      expected += (exp - inc) / disc;
    }
    expected = Math.max(expected, 0);
    expect(calcRequiredCorpus(inputs, 12)).toBeCloseTo(expected, 0);
  });

  it('corpus with inflation rate reset matches manual DCF', () => {
    const inputs = {
      ...baseInputs,
      inflation_rate_resets: [{ year: 5, inflation_rate: 10 }],
    };
    let expected = 0;
    for (let y = 1; y <= 10; y++) {
      // Expense: compounding with changing inflation
      let infFactor = 1;
      for (let yr = 1; yr <= y; yr++) {
        infFactor *= yr < 5 ? 1.06 : 1.10;
      }
      const exp = 70000 * 12 * infFactor;
      const inc = 100000 * 12 * Math.pow(1.05, y);
      expected += (exp - inc) / Math.pow(1.12, y);
    }
    expected = Math.max(expected, 0);
    expect(calcRequiredCorpus(inputs, 12)).toBeCloseTo(expected, 0);
  });

  it('corpus with salary growth reset matches manual DCF', () => {
    const inputs = {
      ...baseInputs,
      salary_growth_resets: [{ year: 5, growth_value: 15 }],
    };
    let expected = 0;
    for (let y = 1; y <= 10; y++) {
      const exp = 70000 * 12 * Math.pow(1.06, y);
      // Income: compounding with changing growth
      let growthFactor = 1;
      for (let yr = 1; yr <= y; yr++) {
        growthFactor *= yr < 5 ? 1.05 : 1.15;
      }
      const inc = 100000 * 12 * growthFactor;
      expected += (exp - inc) / Math.pow(1.12, y);
    }
    expected = Math.max(expected, 0);
    expect(calcRequiredCorpus(inputs, 12)).toBeCloseTo(expected, 0);
  });

  it('all three resets together matches manual DCF', () => {
    const inputs = {
      ...baseInputs,
      salary_growth_resets: [{ year: 5, growth_value: 15 }],
      return_rate_resets: [{ year: 5, return_rate: 8 }],
      inflation_rate_resets: [{ year: 5, inflation_rate: 10 }],
    };
    let expected = 0;
    for (let y = 1; y <= 10; y++) {
      let infFactor = 1;
      for (let yr = 1; yr <= y; yr++) infFactor *= yr < 5 ? 1.06 : 1.10;
      const exp = 70000 * 12 * infFactor;

      let growthFactor = 1;
      for (let yr = 1; yr <= y; yr++) growthFactor *= yr < 5 ? 1.05 : 1.15;
      const inc = 100000 * 12 * growthFactor;

      let disc = 1;
      for (let yr = 1; yr <= y; yr++) disc *= yr < 5 ? 1.12 : 1.08;

      expected += (exp - inc) / disc;
    }
    expected = Math.max(expected, 0);
    expect(calcRequiredCorpus(inputs, 12)).toBeCloseTo(expected, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 6. SIMULATION — simulateNetWorth with rate resets
// ═══════════════════════════════════════════════════════════════════════════

describe('simulateNetWorth with rate resets', () => {
  const baseInputs = {
    monthly_expense: 50000,
    monthly_income: 80000,
    income_growth_type: 'percentage',
    income_growth_value: 5,
    inflation_rate: 6,
    return_rate: 10,
    income_stop_year: 5,
    current_networth: 1000000,
    big_expenses: [],
    big_incomes: [],
    expense_resets: [],
    income_resets: [],
    salary_growth_resets: [],
    return_rate_resets: [],
    inflation_rate_resets: [],
    emis: [],
  };

  it('NW simulation uses return rate reset correctly', () => {
    const inputs = {
      ...baseInputs,
      return_rate_resets: [{ year: 3, return_rate: 6 }],
    };
    const rows = simulateNetWorth(inputs, 10);

    // Year 0: NW = 1000000
    expect(rows[0].nw).toBe(1000000);

    // Year 1: NW = 1000000 * 1.10 - (exp - inc)
    const exp1 = 50000 * 12 * 1.06;
    const inc1 = 80000 * 12 * 1.05;
    const nw1 = 1000000 * 1.10 - (exp1 - inc1);
    expect(rows[1].nw).toBeCloseTo(nw1, 0);

    // Year 3: should use 6% return (reset took effect)
    const exp2 = 50000 * 12 * Math.pow(1.06, 2);
    const inc2 = 80000 * 12 * Math.pow(1.05, 2);
    const nw2 = nw1 * 1.10 - (exp2 - inc2);
    // Year 3: uses 6%
    const exp3 = 50000 * 12 * Math.pow(1.06, 3);
    const inc3 = 80000 * 12 * Math.pow(1.05, 3);
    const nw3 = nw2 * 1.06 - (exp3 - inc3);
    expect(rows[3].nw).toBeCloseTo(nw3, 0);
  });

  it('NW simulation uses inflation rate reset correctly', () => {
    const inputs = {
      ...baseInputs,
      inflation_rate_resets: [{ year: 3, inflation_rate: 10 }],
    };
    const rows = simulateNetWorth(inputs, 10);

    // Year 4: expense should use 6% for years 1-2, 10% for years 3-4
    const exp4 = 50000 * 12 * Math.pow(1.06, 2) * Math.pow(1.10, 2);
    expect(rows[4].expense).toBeCloseTo(exp4, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 7. BACKWARD COMPATIBILITY — no resets = same as before
// ═══════════════════════════════════════════════════════════════════════════

describe('backward compatibility — no resets', () => {
  const inputs = {
    monthly_expense: 70000,
    monthly_income: 100000,
    income_growth_type: 'percentage',
    income_growth_value: 5,
    inflation_rate: 6,
    return_rate: 12,
    income_stop_year: 30,
    current_networth: 500000,
    big_expenses: [{ year: 5, amount: 2000000 }],
    big_incomes: [{ year: 10, amount: 5000000 }],
    expense_resets: [{ year: 5, monthly_expense: 50000 }],
    income_resets: [{ year: 8, monthly_income: 120000 }],
    salary_growth_resets: [],
    return_rate_resets: [],
    inflation_rate_resets: [],
    emis: [{ amount: 30000, from_year: 0, to_year: 15 }],
  };

  it('calcRequiredCorpus unchanged when reset arrays are empty', () => {
    // Compare with and without the empty arrays (should be identical)
    const inputsOld = { ...inputs };
    delete inputsOld.salary_growth_resets;
    delete inputsOld.return_rate_resets;
    delete inputsOld.inflation_rate_resets;

    const corpusNew = calcRequiredCorpus(inputs, 12);
    const corpusOld = calcRequiredCorpus(inputsOld, 12);
    expect(corpusNew).toBeCloseTo(corpusOld, 2);
  });

  it('simulateNetWorth unchanged when reset arrays are empty', () => {
    const inputsOld = { ...inputs };
    delete inputsOld.salary_growth_resets;
    delete inputsOld.return_rate_resets;
    delete inputsOld.inflation_rate_resets;

    const rowsNew = simulateNetWorth(inputs, 12);
    const rowsOld = simulateNetWorth(inputsOld, 12);
    expect(rowsNew.length).toBe(rowsOld.length);
    for (let i = 0; i < rowsNew.length; i++) {
      expect(rowsNew[i].nw).toBeCloseTo(rowsOld[i].nw, 0);
      expect(rowsNew[i].expense).toBeCloseTo(rowsOld[i].expense, 0);
      expect(rowsNew[i].income).toBeCloseTo(rowsOld[i].income, 0);
    }
  });

  it('calcExpenseOnlyCorpus unchanged when reset arrays are empty', () => {
    const inputsOld = { ...inputs };
    delete inputsOld.salary_growth_resets;
    delete inputsOld.return_rate_resets;
    delete inputsOld.inflation_rate_resets;

    expect(calcExpenseOnlyCorpus(inputs, 12)).toBeCloseTo(
      calcExpenseOnlyCorpus(inputsOld, 12), 2,
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 8. MONOTONICITY — sanity checks
// ═══════════════════════════════════════════════════════════════════════════

describe('monotonicity with rate resets', () => {
  const base = {
    monthly_expense: 70000,
    monthly_income: 100000,
    income_growth_type: 'percentage',
    income_growth_value: 5,
    inflation_rate: 6,
    return_rate: 12,
    income_stop_year: 20,
    current_networth: 0,
    big_expenses: [],
    big_incomes: [],
    expense_resets: [],
    income_resets: [],
    salary_growth_resets: [],
    return_rate_resets: [],
    inflation_rate_resets: [],
    emis: [],
  };

  it('lower future return always increases expense-only corpus', () => {
    const c1 = calcExpenseOnlyCorpus(base, 12);
    const c2 = calcExpenseOnlyCorpus({
      ...base, return_rate_resets: [{ year: 5, return_rate: 8 }],
    }, 12);
    expect(c2).toBeGreaterThan(c1);
  });

  it('higher future inflation always increases expense-only corpus', () => {
    const c1 = calcExpenseOnlyCorpus(base, 12);
    const c2 = calcExpenseOnlyCorpus({
      ...base, inflation_rate_resets: [{ year: 5, inflation_rate: 10 }],
    }, 12);
    expect(c2).toBeGreaterThan(c1);
  });

  it('lower future inflation always decreases expense-only corpus', () => {
    const c1 = calcExpenseOnlyCorpus(base, 12);
    const c2 = calcExpenseOnlyCorpus({
      ...base, inflation_rate_resets: [{ year: 5, inflation_rate: 3 }],
    }, 12);
    expect(c2).toBeLessThan(c1);
  });

  it('higher future return always decreases expense-only corpus', () => {
    const c1 = calcExpenseOnlyCorpus(base, 12);
    const c2 = calcExpenseOnlyCorpus({
      ...base, return_rate_resets: [{ year: 5, return_rate: 16 }],
    }, 12);
    expect(c2).toBeLessThan(c1);
  });
});
