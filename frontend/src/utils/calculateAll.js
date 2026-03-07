/**
 * calculateAll.js
 * ===============
 * Browser-side replacement for the Python/Flask backend.
 *
 * Exports a single `calculateAll(inputs)` function that returns
 * the same JSON shape as the old `/api/calculate` endpoint:
 *
 *   { results, projection, sensitivity }
 *
 * All heavy lifting reuses the existing calc.js primitives so that
 * the frontend unit tests (calc.test.js) continue to validate the
 * underlying maths.
 */

import {
  annualIncome,
  annualExpense,
  annualExpenseWithResets,
  pvOfBigExpenses,
  pvOfBigIncomes,
  buildYearMap,
} from './calc.js';

// ─── round helper ─────────────────────────────────────────────────────────
const r2 = (n) => Math.round(n * 100) / 100;

// ─── corpusInfo ───────────────────────────────────────────────────────────
/**
 * Mirrors Python `calculate_corpus()`.
 * Uses a finite-horizon DCF model over `income_stop_year` years.
 *
 * @param {object} inputs        - full inputs object from useCalculator
 * @param {number} returnRatePct - e.g. 12 for 12 %
 * @param {number} [overrideInflationPct] - override inflation_rate (percent)
 * @returns {object}             - corpus info dict matching backend shape
 */
function corpusInfo(inputs, returnRatePct, overrideInflationPct) {
  const inflationPct = overrideInflationPct ?? Number(inputs.inflation_rate);
  const r            = returnRatePct / 100;
  const inf          = inflationPct / 100;
  let   realReturn   = r - inf;
  const stopY        = Number(inputs.income_stop_year ?? 30);
  const baseExp      = Number(inputs.monthly_expense);
  const annualExpY0  = baseExp * 12;
  const annualIncY0  = Number(inputs.monthly_income) * 12;
  const netExpY0     = annualExpY0 - annualIncY0;

  // DCF sum: Σ (expense_y − income_y) / (1+r)^y
  let rawCorpus    = 0;
  let crossoverYear = null;

  for (let y = 1; y <= stopY; y++) {
    const inc = annualIncome(y, { ...inputs, inflation_rate: inflationPct });
    const exp = annualExpenseWithResets(y, baseExp, inflationPct, inputs.expense_resets);
    rawCorpus += (exp - inc) / Math.pow(1 + r, y);
    if (crossoverYear === null && inc >= exp) crossoverYear = y;
  }

  const baseCorpus   = Math.max(rawCorpus, 0);
  const bigExpPV     = pvOfBigExpenses(inputs.big_expenses || [], returnRatePct);
  const bigIncPV     = pvOfBigIncomes(inputs.big_incomes  || [], returnRatePct);
  const totalCorpus  = baseCorpus + bigExpPV - bigIncPV;
  const safeCorpusV  = totalCorpus * 1.2;

  // guard against divide-by-zero downstream
  if (Math.abs(realReturn) < 1e-6) realReturn = 1e-6;

  const viability =
    netExpY0 <= 0
      ? 'Income covers expenses'
      : realReturn > 0
        ? 'Viable'
        : 'Not viable (return < inflation)';

  return {
    return_rate:       returnRatePct,
    inflation_rate:    inflationPct,
    real_return:       r2(realReturn * 100),
    annual_expense_y0: r2(annualExpY0),
    annual_income_y0:  r2(annualIncY0),
    net_expense_y0:    r2(netExpY0),
    base_corpus:       r2(baseCorpus),
    big_expense_pv:    r2(bigExpPV),
    big_income_pv:     r2(bigIncPV),
    total_corpus:      r2(totalCorpus),
    safe_corpus:       r2(safeCorpusV),
    viability,
    crossover_year:    crossoverYear,
  };
}

// ─── yearlyProjection ─────────────────────────────────────────────────────
/**
 * Mirrors Python `calculate_yearly_projection()`.
 * Simulates corpus depletion year-by-year starting from total_corpus.
 *
 * @param {object} inputs
 * @param {number} returnRatePct
 * @returns {Array<object>}
 */
function yearlyProjection(inputs, returnRatePct) {
  const r         = returnRatePct / 100;
  const stopY     = Number(inputs.income_stop_year ?? 30);
  const baseExp   = Number(inputs.monthly_expense);
  const inflPct   = Number(inputs.inflation_rate);

  const bigExpMap = buildYearMap(inputs.big_expenses || []);
  const bigIncMap = buildYearMap(inputs.big_incomes  || []);

  // Starting corpus = total_corpus (from DCF)
  let corpus = corpusInfo(inputs, returnRatePct).total_corpus;

  const rows = [];
  for (let y = 0; y <= stopY; y++) {
    const exp       = annualExpenseWithResets(y, baseExp, inflPct, inputs.expense_resets);
    const inc       = annualIncome(y, inputs);
    const bigExp    = bigExpMap[y] || 0;
    const bigInc    = bigIncMap[y] || 0;
    const net       = exp - inc + bigExp - bigInc;

    const corpusReturn = corpus * r;
    corpus = corpus + corpusReturn - net;

    rows.push({
      year:         y,
      expense:      r2(exp),
      income:       r2(inc + bigInc),
      big_expense:  r2(bigExp),
      big_income:   r2(bigInc),
      net_cashflow: r2(inc + bigInc - exp - bigExp),
      corpus:       r2(Math.max(corpus, 0)),
    });
  }
  return rows;
}

// ─── sensitivityGrid ──────────────────────────────────────────────────────
/**
 * Mirrors Python `calculate_sensitivity()`.
 * 2-D grid: rows = inflation rates [4..8], cols = return rates [10..14].
 *
 * @param {object} inputs
 * @returns {object}  { inflation_rates, return_rates, grid }
 */
function sensitivityGrid(inputs) {
  const inflationRates = [4, 5, 6, 7, 8];
  const returnRates    = [10, 11, 12, 13, 14];

  const grid = inflationRates.map((inf) => {
    const values = {};
    returnRates.forEach((ret) => {
      values[String(ret)] = corpusInfo(inputs, ret, inf).total_corpus;
    });
    return { inflation: inf, values };
  });

  return { inflation_rates: inflationRates, return_rates: returnRates, grid };
}

// ─── calculateAll (public API) ────────────────────────────────────────────
/**
 * Drop-in replacement for the `/api/calculate` backend endpoint.
 * Runs synchronously — no network, no latency.
 *
 * @param {object} inputs - full inputs object from useCalculator
 * @returns {{ results, projection, sensitivity }}
 */
export function calculateAll(inputs) {
  const returnRate = Number(inputs.return_rate ?? 12);

  const results = {
    [String(returnRate)]: corpusInfo(inputs, returnRate),
  };

  const projection = yearlyProjection(inputs, returnRate);
  const sensitivity = sensitivityGrid(inputs);

  return { results, projection, sensitivity };
}
