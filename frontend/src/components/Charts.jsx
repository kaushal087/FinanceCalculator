import React, { useMemo } from 'react';
import {
  ComposedChart, Area, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { formatCompact, formatINR } from '../utils/format';

// ─── Pure helpers ─────────────────────────────────────────────────────────

/** Annual income at year y (0 after stopYear) */
function annualIncome(y, inputs) {
  const base = Number(inputs.monthly_income) * 12;
  const igVal = Number(inputs.income_growth_value);
  const stopY = Number(inputs.income_stop_year ?? 30);
  // Income is earned IN year stopY; first zero-income year is stopY+1
  if (y > stopY) return 0;
  return inputs.income_growth_type === 'percentage'
    ? base * Math.pow(1 + igVal / 100, y)
    : base + igVal * 12 * y;
}

/** Annual expense at year y, inflation-adjusted */
function annualExpense(y, baseMonthlyExp, inflationPct) {
  return Number(baseMonthlyExp) * 12 * Math.pow(1 + inflationPct / 100, y);
}

/**
 * Required corpus TODAY (RAW, possibly negative) so that net worth reaches
 * exactly ₹0 at incomeStopYear when using an end-of-year withdrawal model.
 *   C = Σ (expense_y - income_y) / (1+r)^y  for y = 1..stopY
 *
 * A negative value means income fully covers expenses and no corpus is needed.
 * We keep the raw value for simulation accuracy so that yearlyNW[stopY] ≈ 0.
 */
function calcRequiredCorpusRaw(inputs, returnRate, overrideInflation) {
  const inf = overrideInflation ?? Number(inputs.inflation_rate);
  const r = returnRate / 100;
  const stopY = Number(inputs.income_stop_year ?? 30);
  const baseExp = Number(inputs.monthly_expense);

  let corpus = 0;
  for (let y = 1; y <= stopY; y++) {
    const expense = annualExpense(y, baseExp, inf);
    const income  = annualIncome(y, { ...inputs, inflation_rate: inf });
    corpus += (expense - income) / Math.pow(1 + r, y);
  }

  // Add PV of one-off big expenses
  (inputs.big_expenses || []).forEach((be) => {
    const beYear = Number(be.year);
    if (beYear >= 1) corpus += Number(be.amount) / Math.pow(1 + r, beYear);
  });

  // Subtract PV of one-off big incomes (windfalls reduce required corpus)
  (inputs.big_incomes || []).forEach((bi) => {
    const biYear = Number(bi.year);
    if (biYear >= 1) corpus -= Number(bi.amount) / Math.pow(1 + r, biYear);
  });

  return corpus; // intentionally NOT clamped — required for simulation accuracy
}

/**
 * Display-safe wrapper: a corpus can't be negative in practice.
 * Use this only for UI labels; use calcRequiredCorpusRaw for simulations.
 */
function calcRequiredCorpus(inputs, returnRate, overrideInflation) {
  return Math.max(calcRequiredCorpusRaw(inputs, returnRate, overrideInflation), 0);
}

// ─── Shared UI ───────────────────────────────────────────────────────────

function DualTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-xs min-w-[200px]">
      <p className="font-bold text-slate-200 mb-2">Year {label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }} className="mb-0.5">
          {p.name}: {formatINR(p.value)}
        </p>
      ))}
    </div>
  );
}

// ─── Chart 1: Net Worth · Income · Expense Projection ────────────────────
export function IncomeExpenseChart({ inputs }) {
  const stopY    = Number(inputs?.income_stop_year ?? 30);
  const midRate  = Number(inputs?.return_rate ?? 8);
  const r        = midRate / 100;
  const baseExp  = Number(inputs?.monthly_expense ?? 0);
  const inflation = Number(inputs?.inflation_rate ?? 6);

  const requiredCorpus = useMemo(
    () => (inputs ? calcRequiredCorpus(inputs, midRate) : 0),
    [inputs, midRate],
  );

  // Raw (possibly negative) corpus used in simulation so that nw → 0 at stopY
  const rawCorpusForSim = useMemo(
    () => (inputs ? calcRequiredCorpusRaw(inputs, midRate) : 0),
    [inputs, midRate],
  );

  const data = useMemo(() => {
    if (!inputs) return [];
    const rows = [];

    // Build year-keyed maps for fast lookup
    const bigExpMap = {};
    (inputs.big_expenses || []).forEach((be) => {
      const y = Number(be.year);
      bigExpMap[y] = (bigExpMap[y] || 0) + Number(be.amount);
    });
    const bigIncMap = {};
    (inputs.big_incomes || []).forEach((bi) => {
      const y = Number(bi.year);
      bigIncMap[y] = (bigIncMap[y] || 0) + Number(bi.amount);
    });

    rows.push({
      year: 0,
      'Net Worth':       Math.round(Math.max(rawCorpusForSim, 0)),
      'Annual Income':   Math.round(annualIncome(0, inputs)),
      'Annual Expenses': Math.round(annualExpense(0, baseExp, inflation)),
    });

    // Floor at 0: if rawCorpus < 0 (income > expenses), no corpus needed.
    // Starting nw at 0 ensures it never compounds from a negative base.
    let nw = Math.max(rawCorpusForSim, 0);
    for (let y = 1; y <= stopY; y++) {
      // Expense at year y is inflation-adjusted from previous year's base (compounding)
      const expense      = annualExpense(y, baseExp, inflation);
      const income       = annualIncome(y, inputs);
      const bigExpAtYear = bigExpMap[y] || 0;
      const bigIncAtYear = bigIncMap[y] || 0;

      // Net worth: compounds previous year's net worth, applies all income
      // (regular + big), subtracts expenses and big expenses
      nw = nw * (1 + r) - (expense - income) - bigExpAtYear + bigIncAtYear;
      // Clamp: corpus cannot go negative in real life (once empty, stop withdrawing)
      nw = Math.max(nw, 0);

      rows.push({
        year: y,
        'Net Worth':       Math.round(nw),
        'Annual Income':   Math.round(income + bigIncAtYear),
        // Expense line spikes in big-expense years so the dip is visible
        'Annual Expenses': Math.round(expense + bigExpAtYear),
      });
    }
    // One extra point to show income dropping to 0 after the horizon
    rows.push({
      year: stopY + 1,
      'Net Worth':       0,
      'Annual Income':   0,
      'Annual Expenses': Math.round(annualExpense(stopY + 1, baseExp, inflation)),
    });
    return rows;
  }, [inputs, rawCorpusForSim, r, stopY, baseExp, inflation]);

  // Crossover = first year when regular (non-big) income >= regular (non-big) expense.
  // Use separate calc so a big-expense spike doesn't mask a real crossover year.
  const crossoverYear = useMemo(() => {
    for (let y = 1; y <= stopY + 1; y++) {
      const inc = annualIncome(y, inputs);
      const exp = annualExpense(y, baseExp, inflation);
      if (inc >= exp) return y;
    }
    return null;
  }, [inputs, stopY, baseExp, inflation]);

  if (!data.length) return null;

  return (
    <div className="card space-y-4">
      {/* Header + corpus badge */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
            <span>📈</span> Net Worth · Income · Expenses — {stopY}-Year Projection
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {midRate}% return · {inflation}% inflation · income grows {inputs?.income_growth_value}
            {inputs?.income_growth_type === 'percentage' ? '% p.a.' : '₹/yr abs'}
          </p>
        </div>
        <div className="text-right bg-blue-950/50 border border-blue-700 rounded-xl px-4 py-2">
          <p className="text-xs text-slate-400">Required Corpus Today</p>
          <p className="text-3xl font-extrabold text-blue-400 leading-tight">{formatCompact(requiredCorpus)}</p>
          <p className="text-xs text-slate-400">net worth → ₹0 exactly at year {stopY}</p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={380}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
          <defs>
            <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#60a5fa" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#60a5fa" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

          {/* Single shared Y-axis (all values in ₹) */}
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: '#94a3b8', fontSize: 11 }} width={80}
          />
          <XAxis
            dataKey="year"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            label={{ value: 'Years from now', position: 'insideBottomRight',
                     offset: -5, fill: '#64748b', fontSize: 11 }}
          />
          <Tooltip content={<DualTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8', paddingTop: 8 }} />

          {/* ₹0 baseline */}
          <ReferenceLine y={0} stroke="#475569" strokeDasharray="2 2" />

          {/* Income-stops / horizon year */}
          <ReferenceLine
            x={stopY}
            stroke="#f87171" strokeDasharray="5 3"
            label={{ value: `Yr ${stopY}: end`, fill: '#f87171',
                     fontSize: 10, position: 'insideTopLeft' }}
          />

          {/* Freedom crossover year */}
          {crossoverYear != null && (
            <ReferenceLine
              x={crossoverYear}
              stroke="#fbbf24" strokeDasharray="4 2"
              label={{ value: `Freedom Yr ${crossoverYear}`, fill: '#fbbf24',
                       fontSize: 10, position: 'insideTopRight' }}
            />
          )}

          {/* Net Worth — large area */}
          <Area
            type="monotone" dataKey="Net Worth"
            stroke="#60a5fa" fill="url(#nwGrad)"
            strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          {/* Annual Income */}
          <Line
            type="monotone" dataKey="Annual Income"
            stroke="#34d399" strokeWidth={2} dot={false}
            isAnimationActive={false}
          />
          {/* Annual Expenses */}
          <Line
            type="monotone" dataKey="Annual Expenses"
            stroke="#f87171" strokeWidth={2} dot={false} strokeDasharray="4 2"
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-5 justify-center text-xs text-slate-400 pt-1 border-t border-slate-800">
        <span><span className="text-blue-400 font-semibold">━━ Net Worth</span> — corpus depletes to ₹0 at year {stopY}</span>
        <span><span className="text-green-400 font-semibold">━━ Annual Income</span> — earned through year {stopY}, stops after</span>
        <span><span className="text-red-400 font-semibold">╌╌ Annual Expenses</span> — inflation-adjusted (spikes at big-expense years)</span>
        {crossoverYear != null && (
          <span className="text-yellow-400">🏁 Income ≥ Expenses from year {crossoverYear}</span>
        )}
      </div>
    </div>
  );
}

// ─── Chart 2: Comparative Net Worth — 9 Scenarios (fixed grid) ────────────
const COMP_RETURNS    = [10, 11, 12];
const COMP_INFLATIONS = [6, 7, 8];

// Color family by return rate; shade by inflation (6=light, 7=mid, 8=dark)
const RETURN_COLORS = {
  10: { light: '#93c5fd', mid: '#60a5fa', dark: '#3b82f6' },
  11: { light: '#6ee7b7', mid: '#34d399', dark: '#10b981' },
  12: { light: '#fcd34d', mid: '#f59e0b', dark: '#ea580c' },
};
const INF_SHADE = { 6: 'light', 7: 'mid', 8: 'dark' };
const INF_DASHES = { 6: undefined, 7: '5 3', 8: '2 2' };

function CompTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-xs min-w-[240px]">
      <p className="font-bold text-slate-200 mb-2">Year {label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }} className="mb-0.5">
          {p.name}: {formatCompact(p.value)}
        </p>
      ))}
    </div>
  );
}

export function ComparativeNetWorthChart({ inputs }) {
  const stopY   = Number(inputs?.income_stop_year ?? 30);
  const baseExp = Number(inputs?.monthly_expense ?? 0);

  const { chartData, lines } = useMemo(() => {
    if (!inputs) return { chartData: [], lines: [] };

    const bigExpMap = {};
    (inputs.big_expenses || []).forEach((be) => {
      const y = Number(be.year);
      bigExpMap[y] = (bigExpMap[y] || 0) + Number(be.amount);
    });
    const bigIncMap = {};
    (inputs.big_incomes || []).forEach((bi) => {
      const y = Number(bi.year);
      bigIncMap[y] = (bigIncMap[y] || 0) + Number(bi.amount);
    });

    const scenarioLines = [];

    for (const ret of COMP_RETURNS) {
      for (const inf of COMP_INFLATIONS) {
        const key   = `R${ret}_I${inf}`;
        const label = `${ret}% ret, ${inf}% inf`;
        const r     = ret / 100;
        const overrideInputs = { ...inputs, inflation_rate: inf };

        const rawCorpus = calcRequiredCorpusRaw(overrideInputs, ret, inf);
        // Start from max(rawCorpus, 0): no negative starting corpus in simulation
        let nw = Math.max(rawCorpus, 0);

        const yearlyNW = new Array(stopY + 1);
        yearlyNW[0] = Math.max(rawCorpus, 0);

        for (let y = 1; y <= stopY; y++) {
          // Expense: compounded from previous year's base (inflation-adjusted)
          const expense      = annualExpense(y, baseExp, inf);
          const income       = annualIncome(y, overrideInputs);
          const bigExpAtYear = bigExpMap[y] || 0;
          const bigIncAtYear = bigIncMap[y] || 0;

          // Net worth after income (regular + big), expenses, and big expenses
          nw = nw * (1 + r) - (expense - income) - bigExpAtYear + bigIncAtYear;
          // Clamp: in real life corpus cannot go below 0
          nw = Math.max(nw, 0);
          yearlyNW[y] = Math.round(nw);
        }

        const color = RETURN_COLORS[ret][INF_SHADE[inf]];
        scenarioLines.push({ key, label, yearlyNW, color, dash: INF_DASHES[inf] });
      }
    }

    // Build chart data array [{year: 0, R10_I6: nw, ...}, ...]
    const data = [];
    for (let y = 0; y <= stopY; y++) {
      const row = { year: y };
      scenarioLines.forEach(({ key, yearlyNW: nwArr }) => {
        row[key] = nwArr[y] ?? 0;
      });
      data.push(row);
    }

    return { chartData: data, lines: scenarioLines };
  }, [inputs, stopY, baseExp]);

  if (!inputs) return null;

  return (
    <div className="card space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
          <span>🌡️</span> Net Worth Comparison — 9 Scenarios
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Fixed grid: returns 10/11/12% × inflation 6/7/8%. Each line auto-calculates its required
          starting corpus so net worth → ₹0 at year {stopY}.
        </p>
        <div className="flex flex-wrap gap-4 mt-2 text-xs text-slate-400">
          <span>
            <span className="font-semibold text-slate-300">Return color: </span>
            {COMP_RETURNS.map((ret) => (
              <span key={ret} style={{ color: RETURN_COLORS[ret].mid }} className="mr-3">● {ret}%</span>
            ))}
          </span>
          <span>
            <span className="font-semibold text-slate-300">Inflation style: </span>
            <span className="mr-3">━ 6%</span>
            <span className="mr-3">╌ 7%</span>
            <span>┄ 8%</span>
          </span>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: '#94a3b8', fontSize: 11 }} width={80}
          />
          <XAxis
            dataKey="year"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            label={{ value: 'Years from now', position: 'insideBottomRight',
                     offset: -5, fill: '#64748b', fontSize: 11 }}
          />
          <Tooltip content={<CompTooltip />} />
          <Legend
            formatter={(value) => {
              const line = lines.find((l) => l.key === value);
              return line ? line.label : value;
            }}
            wrapperStyle={{ fontSize: 11, color: '#94a3b8', paddingTop: 8 }}
          />
          <ReferenceLine y={0} stroke="#475569" strokeDasharray="2 2" />

          {lines.map(({ key, color, dash }) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={color}
              strokeWidth={1.8}
              strokeDasharray={dash}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-x-6 gap-y-1 pt-2 border-t border-slate-800 text-xs text-slate-500">
        <span>Higher return → higher net worth (same color family)</span>
        <span>Higher inflation → faster depletion (darker shade, dashed)</span>
        <span>Big expenses &amp; incomes from your plan are reflected in all 9 scenarios</span>
      </div>
    </div>
  );
}
