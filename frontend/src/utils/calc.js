/**
 * Pure financial calculation functions.
 *
 * All functions are framework-free (no React) so they can be:
 *   - unit-tested in isolation
 *   - reused across charts, hooks, and future server-less mode
 *
 * Notation used in comments
 * -------------------------
 *   r        annual return rate (decimal, e.g. 0.08 = 8%)
 *   inf      annual inflation rate (decimal)
 *   y        year index (0 = today, 1 = end of year 1, …)
 *   PV(x,y)  present value of x received y years from now = x / (1+r)^y
 */

// ─── Year-0 helpers ────────────────────────────────────────────────────────

/**
 * Annual income at year y.
 *
 * @param {number} y          - year index (0 = current year)
 * @param {object} inputs     - { monthly_income, income_growth_type,
 *                                income_growth_value, income_stop_year }
 * @returns {number}          - rupee amount
 *
 * Rules:
 *   - income_growth_type === 'percentage': base * (1 + rate)^y  (compound)
 *   - income_growth_type === 'absolute':   base + increment_per_month*12*y
 *   - y > income_stop_year                => 0  (retired / sabbatical)
 */
export function annualIncome(y, inputs) {
  const base  = Number(inputs.monthly_income) * 12;
  const igVal = Number(inputs.income_growth_value);
  const stopY = Number(inputs.income_stop_year ?? 9999);
  if (y > stopY) return 0;
  return inputs.income_growth_type === 'percentage'
    ? base * Math.pow(1 + igVal / 100, y)
    : base + igVal * 12 * y;
}

/**
 * Inflation-adjusted annual expense at year y.
 *
 * @param {number} y              - year index
 * @param {number} baseMonthlyExp - today's monthly expense (₹)
 * @param {number} inflationPct   - inflation rate in percent (e.g. 6 for 6%)
 * @returns {number}
 */
export function annualExpense(y, baseMonthlyExp, inflationPct) {
  return Number(baseMonthlyExp) * 12 * Math.pow(1 + inflationPct / 100, y);
}

/**
 * Annual income at year y, accounting for income resets AND salary growth resets.
 *
 * Works just like annualExpenseWithResets: find the latest reset year ≤ y,
 * use its monthly_income as the new base, and grow only the years *after* that reset.
 * Growth rate may change at different years via salary_growth_resets.
 *
 * @param {number} y              - year index
 * @param {object} inputs         - { monthly_income, income_growth_type,
 *                                    income_growth_value, income_stop_year,
 *                                    salary_growth_resets }
 * @param {Array}  incomeResets   - array of { year: number, monthly_income: number }
 * @returns {number}              - rupee amount
 */
export function annualIncomeWithResets(y, inputs, incomeResets) {
  const stopY = Number(inputs.income_stop_year ?? 9999);
  if (y > stopY) return 0;

  const salaryGrowthResets = inputs.salary_growth_resets || [];
  const igVal = Number(inputs.income_growth_value);

  const resets = (incomeResets || []).filter(
    (r) => Number(r.monthly_income) >= 0 && Number(r.year) > 0 && Number(r.year) <= y,
  );

  let base, startYear;
  if (resets.length === 0) {
    base = Number(inputs.monthly_income);
    startYear = 0;
  } else {
    const latest = resets.reduce((best, r) => (Number(r.year) > Number(best.year) ? r : best));
    base = Number(latest.monthly_income);
    startYear = Number(latest.year);
  }

  if (inputs.income_growth_type === 'percentage') {
    // Compound with potentially changing growth rates
    const factor = compoundFactorWithResets(startYear, y, igVal, salaryGrowthResets, 'growth_value');
    return base * 12 * factor;
  } else {
    // Absolute growth: use the rate at each year
    let totalAbsGrowth = 0;
    for (let yr = startYear + 1; yr <= y; yr++) {
      totalAbsGrowth += getSalaryGrowthAtYear(yr, igVal, salaryGrowthResets);
    }
    return base * 12 + totalAbsGrowth * 12;
  }
}

/**
 * Return the set of year values that appear more than once in an array of
 * reset objects.  Works for both expense_resets and income_resets.
 *
 * @param {Array}  items    - array of reset objects
 * @param {string} yearKey  - key whose value is the year (default: 'year')
 * @returns {Set<number>}   - duplicate year values
 */
export function findDuplicateYears(items, yearKey = 'year') {
  const counts = {};
  (items || []).forEach((item) => {
    const y = Number(item[yearKey]);
    counts[y] = (counts[y] || 0) + 1;
  });
  return new Set(
    Object.entries(counts)
      .filter(([, c]) => c > 1)
      .map(([y]) => Number(y)),
  );
}

/**
 * Total flat EMI outflow at year y — NO inflation is applied.
 * Returns the sum of monthly_amounts × 12 for all EMIs active during year y.
 * An EMI is active when: from_year <= y <= to_year.
 *
 * @param {number} y     - year index (0 = today)
 * @param {Array}  emis  - array of { amount, from_year, to_year }
 * @returns {number}     - total annual EMI outflow at year y (rupees)
 */
export function annualEmiAtYear(y, emis) {
  return (emis || []).reduce((sum, emi) => {
    const fromY = Number(emi.from_year ?? 0);
    const toY   = Number(emi.to_year   ?? 9999);
    const amt   = Number(emi.amount    ?? 0);
    if (amt > 0 && y >= fromY && y <= toY) {
      return sum + amt * 12;
    }
    return sum;
  }, 0);
}

/**
 * Inflation-adjusted annual expense at year y, accounting for expense resets
 * AND inflation rate resets.
 *
 * An expense reset means: from a given year the monthly base expense changes
 * (e.g. moving cities, buying a house, kids leaving home). Inflation continues
 * at the applicable rate from the new base, compounding only the years *after* the reset.
 * Inflation rate itself may change at different years via inflation_rate_resets.
 *
 * @param {number} y                   - year index
 * @param {number} baseMonthlyExp      - original monthly expense at year 0 (₹)
 * @param {number} inflationPct        - base inflation rate in percent (e.g. 6 for 6%)
 * @param {Array}  expenseResets       - array of { year: number, monthly_expense: number }
 * @param {Array}  inflationRateResets - array of { year: number, inflation_rate: number }
 * @returns {number}
 */
export function annualExpenseWithResets(y, baseMonthlyExp, inflationPct, expenseResets, inflationRateResets) {
  const resets = (expenseResets || []).filter(
    (r) => Number(r.monthly_expense) > 0 && Number(r.year) > 0 && Number(r.year) <= y,
  );

  let base, startYear;
  if (resets.length === 0) {
    base = Number(baseMonthlyExp);
    startYear = 0;
  } else {
    const latest = resets.reduce((best, r) => (Number(r.year) > Number(best.year) ? r : best));
    base = Number(latest.monthly_expense);
    startYear = Number(latest.year);
  }

  // Compound inflation from startYear to y, using potentially changing inflation rates
  const factor = compoundFactorWithResets(startYear, y, inflationPct, inflationRateResets, 'inflation_rate');
  return base * 12 * factor;
}

// ─── Present-value helpers ─────────────────────────────────────────────────

/**
 * Sum of present values of a list of big one-off expense events.
 * Each item: { year: number, amount: number }
 * Year 0 expenses are taken at face value (no discounting).
 *
 * @param {Array}  bigExpenses      - array of { year, amount }
 * @param {number} returnRatePct    - return rate in percent (e.g. 12)
 * @param {Array}  returnRateResets - [{year, return_rate}]
 * @returns {number}
 */
export function pvOfBigExpenses(bigExpenses, returnRatePct, returnRateResets) {
  return (bigExpenses || []).reduce((sum, be) => {
    const yr  = Number(be.year);
    const amt = Number(be.amount);
    if (yr <= 0) return sum + amt;
    const discountFactor = cumulativeDiscountFactor(yr, returnRatePct, returnRateResets);
    return sum + amt / discountFactor;
  }, 0);
}

/**
 * Sum of present values of a list of big one-off income events (windfalls).
 * Each item: { year: number, amount: number }
 *
 * @param {Array}  bigIncomes       - array of { year, amount }
 * @param {number} returnRatePct    - return rate in percent
 * @param {Array}  returnRateResets - [{year, return_rate}]
 * @returns {number}
 */
export function pvOfBigIncomes(bigIncomes, returnRatePct, returnRateResets) {
  return (bigIncomes || []).reduce((sum, bi) => {
    const yr  = Number(bi.year);
    const amt = Number(bi.amount);
    if (yr <= 0) return sum + amt;
    const discountFactor = cumulativeDiscountFactor(yr, returnRatePct, returnRateResets);
    return sum + amt / discountFactor;
  }, 0);
}

// ─── Corpus formulas ──────────────────────────────────────────────────────

/**
 * Required corpus TODAY (raw, may be negative) using DCF over the horizon.
 *
 *   C = Σ (expense_y − income_y) / (1+r)^y   for y = 1..stopY
 *     + Σ PV(big_expense)
 *     − Σ PV(big_income)
 *
 * Negative result means income fully covers expenses — no corpus required.
 * NOT clamped, so calling code can use the signed value for accurate simulation.
 *
 * @param {object} inputs      - full inputs object
 * @param {number} returnRate  - return rate in percent (e.g. 8)
 * @param {number} [overrideInflation] - override inflation_rate (percent)
 * @returns {number}
 */
export function calcRequiredCorpusRaw(inputs, returnRate, overrideInflation) {
  const inf     = overrideInflation ?? Number(inputs.inflation_rate);
  const stopY   = Number(inputs.income_stop_year ?? 30);
  const baseExp = Number(inputs.monthly_expense);
  const returnRateResets    = inputs.return_rate_resets || [];
  const inflationRateResets = inputs.inflation_rate_resets || [];

  let corpus = 0;
  for (let y = 1; y <= stopY; y++) {
    const exp = annualExpenseWithResets(y, baseExp, inf, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(y, inputs.emis);
    const inc = annualIncomeWithResets(y, { ...inputs, inflation_rate: inf }, inputs.income_resets);
    const discountFactor = cumulativeDiscountFactor(y, returnRate, returnRateResets);
    corpus += (exp - inc) / discountFactor;
  }

  corpus += pvOfBigExpenses(inputs.big_expenses, returnRate, returnRateResets);
  corpus -= pvOfBigIncomes(inputs.big_incomes, returnRate, returnRateResets);

  return corpus; // intentionally NOT clamped
}

/**
 * Required corpus TODAY (display-safe: clamped to ≥ 0).
 * Use calcRequiredCorpusRaw for simulation accuracy.
 *
 * @param {object} inputs
 * @param {number} returnRate  - percent
 * @param {number} [overrideInflation]
 * @returns {number}
 */
export function calcRequiredCorpus(inputs, returnRate, overrideInflation) {
  return Math.max(calcRequiredCorpusRaw(inputs, returnRate, overrideInflation), 0);
}

/**
 * Expense-only corpus: corpus needed to fund ALL expenses with NO regular income.
 *
 *   C = Σ expense_y / (1+r)^y   for y = 1..stopY
 *     + Σ PV(big_expense)
 *     − Σ PV(big_income)   ← windfalls still reduce required corpus
 *
 * Always ≥ 0.
 *
 * @param {object} inputs
 * @param {number} returnRate  - percent
 * @param {number} [overrideInflation]
 * @returns {number}
 */
export function calcExpenseOnlyCorpus(inputs, returnRate, overrideInflation) {
  const inf     = overrideInflation ?? Number(inputs.inflation_rate);
  const stopY   = Number(inputs.income_stop_year ?? 30);
  const baseExp = Number(inputs.monthly_expense);
  const returnRateResets    = inputs.return_rate_resets || [];
  const inflationRateResets = inputs.inflation_rate_resets || [];

  let corpus = 0;
  for (let y = 1; y <= stopY; y++) {
    const exp = annualExpenseWithResets(y, baseExp, inf, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(y, inputs.emis);
    const discountFactor = cumulativeDiscountFactor(y, returnRate, returnRateResets);
    corpus += exp / discountFactor;
  }

  corpus += pvOfBigExpenses(inputs.big_expenses, returnRate, returnRateResets);
  corpus -= pvOfBigIncomes(inputs.big_incomes, returnRate, returnRateResets);

  return Math.max(corpus, 0);
}

// ─── Year-by-year simulations ─────────────────────────────────────────────

/**
 * Simulate net worth year-by-year starting from current_networth (Chart 1 logic).
 *
 * Each year:
 *   NW_y = NW_{y-1} * (1+r) − (expense_y − income_y) − big_expense_y + big_income_y
 *
 * Net worth CAN go negative (debt compounds just like investments).
 *
 * @param {object} inputs
 * @param {number} returnRatePct - percent
 * @returns {Array<{year, nw, expense, income}>}
 */
export function simulateNetWorth(inputs, returnRatePct) {
  const stopY     = Number(inputs.income_stop_year ?? 30);
  const baseExp   = Number(inputs.monthly_expense);
  const inflation = Number(inputs.inflation_rate);
  const startNW = Number(inputs.current_networth ?? 0);
  const returnRateResets    = inputs.return_rate_resets || [];
  const inflationRateResets = inputs.inflation_rate_resets || [];

  const bigExpMap = buildYearMap(inputs.big_expenses);
  const bigIncMap = buildYearMap(inputs.big_incomes);

  const rows = [];
  let nw = startNW;

  for (let y = 0; y <= stopY; y++) {
    const exp = annualExpenseWithResets(y, baseExp, inflation, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(y, inputs.emis);
    const inc       = annualIncomeWithResets(y, inputs, inputs.income_resets);
    const bigExp    = bigExpMap[y] || 0;
    const bigInc    = bigIncMap[y] || 0;

    if (y === 0) {
      rows.push({ year: 0, nw: Math.round(nw), expense: Math.round(exp), income: Math.round(inc) });
    } else {
      const r = getReturnRateAtYear(y, returnRatePct, returnRateResets) / 100;
      nw = nw * (1 + r) - (exp - inc) - bigExp + bigInc;
      rows.push({ year: y, nw: Math.round(nw), expense: Math.round(exp + bigExp), income: Math.round(inc + bigInc) });
    }
  }
  return rows;
}

/**
 * Simulate expense-only corpus depletion year-by-year (Chart 3 logic).
 *
 * Starts at calcExpenseOnlyCorpus; each year:
 *   corpus_y = corpus_{y-1} * (1+r) − expense_y − big_expense_y + big_income_y
 *
 * Corpus reaches ≈ ₹0 at year stopY by DCF construction.
 * Regular monthly income is NOT factored (income-independent).
 *
 * @param {object} inputs
 * @param {number} returnRatePct - percent
 * @returns {Array<{year, corpus, expense}>}
 */
export function simulateExpenseOnlyCorpus(inputs, returnRatePct) {
  const stopY     = Number(inputs.income_stop_year ?? 30);
  const baseExp   = Number(inputs.monthly_expense);
  const inflation = Number(inputs.inflation_rate);
  const startCorpus = calcExpenseOnlyCorpus(inputs, returnRatePct);
  const returnRateResets    = inputs.return_rate_resets || [];
  const inflationRateResets = inputs.inflation_rate_resets || [];

  const bigExpMap = buildYearMap(inputs.big_expenses);
  const bigIncMap = buildYearMap(inputs.big_incomes);

  const rows = [];
  let corpus = startCorpus;

  rows.push({ year: 0, corpus: Math.round(corpus), expense: Math.round(annualExpenseWithResets(0, baseExp, inflation, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(0, inputs.emis)) });

  for (let y = 1; y <= stopY; y++) {
    const exp = annualExpenseWithResets(y, baseExp, inflation, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(y, inputs.emis);
    const bigExp = bigExpMap[y] || 0;
    const bigInc = bigIncMap[y] || 0;
    const r = getReturnRateAtYear(y, returnRatePct, returnRateResets) / 100;
    corpus = corpus * (1 + r) - exp - bigExp + bigInc;
    rows.push({ year: y, corpus: Math.round(corpus), expense: Math.round(exp + bigExp) });
  }
  return rows;
}

// ─── Derived metrics ──────────────────────────────────────────────────────

/**
 * Find the first year where corpus returns alone cover annual expenses.
 *   nw * returnRate >= annualExpense(y)
 *
 * @param {Array}  nwRows       - output of simulateNetWorth
 * @param {number} returnRatePct
 * @param {number} baseMonthlyExp
 * @param {number} inflationPct
 * @returns {number|null}
 */
export function financialFreedomYear(nwRows, returnRatePct, baseMonthlyExp, inflationPct, expenseResets, emis = [], returnRateResets, inflationRateResets) {
  for (const row of nwRows) {
    const r   = getReturnRateAtYear(row.year || 1, returnRatePct, returnRateResets) / 100;
    const inf = getInflationRateAtYear(row.year || 1, inflationPct, inflationRateResets) / 100;
    const realR = r - inf;
    if (realR <= 0) continue;
    const exp = annualExpenseWithResets(row.year, baseMonthlyExp, inflationPct, expenseResets, inflationRateResets) + annualEmiAtYear(row.year, emis);
    if (row.nw > 0 && row.nw * realR >= exp) return row.year;
  }
  return null;
}

/**
 * Find the first year where income overtakes expense (crossover).
 *
 * @param {object} inputs
 * @param {number} returnRatePct
 * @returns {number|null}
 */
export function incomeCrossoverYear(inputs, returnRatePct) {
  const stopY     = Number(inputs.income_stop_year ?? 30);
  const baseExp   = Number(inputs.monthly_expense);
  const inflation = Number(inputs.inflation_rate);
  const inflationRateResets = inputs.inflation_rate_resets || [];
  for (let y = 1; y <= stopY; y++) {
    const inc = annualIncomeWithResets(y, inputs, inputs.income_resets);
    const exp = annualExpenseWithResets(y, baseExp, inflation, inputs.expense_resets, inflationRateResets) + annualEmiAtYear(y, inputs.emis);
    if (inc >= exp) return y;
  }
  return null;
}

/**
 * Safe corpus = total_corpus * 1.20 (+20% buffer).
 * @param {number} totalCorpus
 * @returns {number}
 */
export function safeCorpus(totalCorpus) {
  return totalCorpus * 1.2;
}

// ─── Rate-change helpers ──────────────────────────────────────────────────

/**
 * Get the applicable salary growth rate at year y, given growth rate resets.
 * A reset at year Y means: from year Y onward, growth_value changes.
 *
 * @param {number} y                  - year index
 * @param {number} baseGrowthValue    - initial growth value (percent or absolute)
 * @param {Array}  salaryGrowthResets - [{year, growth_value}]
 * @returns {number}
 */
export function getSalaryGrowthAtYear(y, baseGrowthValue, salaryGrowthResets) {
  const applicable = (salaryGrowthResets || []).filter(
    (r) => Number(r.year) > 0 && Number(r.year) <= y,
  );
  if (applicable.length === 0) return baseGrowthValue;
  const latest = applicable.reduce((best, r) => (Number(r.year) > Number(best.year) ? r : best));
  return Number(latest.growth_value);
}

/**
 * Get the applicable return rate at year y, given return rate resets.
 *
 * @param {number} y                - year index
 * @param {number} baseReturnRate   - initial return rate (percent)
 * @param {Array}  returnRateResets - [{year, return_rate}]
 * @returns {number}
 */
export function getReturnRateAtYear(y, baseReturnRate, returnRateResets) {
  const applicable = (returnRateResets || []).filter(
    (r) => Number(r.year) > 0 && Number(r.year) <= y,
  );
  if (applicable.length === 0) return baseReturnRate;
  const latest = applicable.reduce((best, r) => (Number(r.year) > Number(best.year) ? r : best));
  return Number(latest.return_rate);
}

/**
 * Get the applicable inflation rate at year y, given inflation rate resets.
 *
 * @param {number} y                    - year index
 * @param {number} baseInflationRate    - initial inflation rate (percent)
 * @param {Array}  inflationRateResets  - [{year, inflation_rate}]
 * @returns {number}
 */
export function getInflationRateAtYear(y, baseInflationRate, inflationRateResets) {
  const applicable = (inflationRateResets || []).filter(
    (r) => Number(r.year) > 0 && Number(r.year) <= y,
  );
  if (applicable.length === 0) return baseInflationRate;
  const latest = applicable.reduce((best, r) => (Number(r.year) > Number(best.year) ? r : best));
  return Number(latest.inflation_rate);
}

/**
 * Compute compound growth factor from startYear+1 to endYear,
 * applying rate resets along the way. Works for percentage-based growth.
 *
 * @param {number} startYear         - year to start compounding FROM (exclusive)
 * @param {number} endYear           - year to compound TO (inclusive)
 * @param {number} baseRate          - base rate in percent
 * @param {Array}  rateResets        - [{year, value}] — value field depends on usage
 * @param {string} valueKey          - key in reset object holding the rate value
 * @returns {number}                 - compound factor (e.g. 1.08^2 * 1.12^3)
 */
export function compoundFactorWithResets(startYear, endYear, baseRate, rateResets, valueKey) {
  let factor = 1;
  for (let y = startYear + 1; y <= endYear; y++) {
    const applicable = (rateResets || []).filter(
      (r) => Number(r.year) > 0 && Number(r.year) <= y,
    );
    let rate = baseRate;
    if (applicable.length > 0) {
      const latest = applicable.reduce((best, r) => (Number(r.year) > Number(best.year) ? r : best));
      rate = Number(latest[valueKey]);
    }
    factor *= (1 + rate / 100);
  }
  return factor;
}

/**
 * Compute cumulative discount factor from year 1 to year y.
 * Returns Π(1 + r_i) for i = 1..y, where r_i may change based on resets.
 *
 * @param {number} y                - year to discount to
 * @param {number} baseReturnRate   - base return rate in percent
 * @param {Array}  returnRateResets - [{year, return_rate}]
 * @returns {number}
 */
export function cumulativeDiscountFactor(y, baseReturnRate, returnRateResets) {
  let factor = 1;
  for (let yr = 1; yr <= y; yr++) {
    const rate = getReturnRateAtYear(yr, baseReturnRate, returnRateResets);
    factor *= (1 + rate / 100);
  }
  return factor;
}

// ─── Internal helpers ─────────────────────────────────────────────────────

/**
 * Convert array of { year, amount } into an object keyed by year.
 * Multiple entries for the same year are summed.
 *
 * @param {Array} items
 * @returns {object}
 */
export function buildYearMap(items) {
  const map = {};
  (items || []).forEach((item) => {
    const y = Number(item.year);
    map[y] = (map[y] || 0) + Number(item.amount);
  });
  return map;
}
