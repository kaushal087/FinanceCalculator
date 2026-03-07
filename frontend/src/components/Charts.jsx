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

/**
 * Expense-only corpus: PV of ALL future expenses minus PV of big income windfalls.
 * Regular monthly salary is NOT included — only one-off big income events reduce corpus.
 * This answers: "how much money do I need TODAY so that, after all expenses and
 * big-ticket windfalls, the corpus reaches exactly ₹0 at the end of N years?"
 *
 * Formula: Σ expense_y / (1+r)^y  − Σ big_income_y / (1+r)^y
 * Result is clamped to ≥ 0 (windfalls can't make corpus negative).
 */
function calcExpenseOnlyCorpus(inputs, returnRate, overrideInflation) {
  const inf     = overrideInflation ?? Number(inputs.inflation_rate);
  const r       = returnRate / 100;
  const stopY   = Number(inputs.income_stop_year ?? 30);
  const baseExp = Number(inputs.monthly_expense);

  let corpus = 0;
  for (let y = 1; y <= stopY; y++) {
    corpus += annualExpense(y, baseExp, inf) / Math.pow(1 + r, y);
  }

  // Add PV of one-off big expenses
  (inputs.big_expenses || []).forEach((be) => {
    const beYear = Number(be.year);
    if (beYear >= 1) corpus += Number(be.amount) / Math.pow(1 + r, beYear);
  });

  // Subtract PV of one-off big incomes (windfalls reduce corpus needed)
  (inputs.big_incomes || []).forEach((bi) => {
    const biYear = Number(bi.year);
    if (biYear >= 1) corpus -= Number(bi.amount) / Math.pow(1 + r, biYear);
  });

  return Math.max(corpus, 0); // windfalls can't make corpus negative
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

// ─── Chart 1: Current Net Worth vs Expenses ───────────────────────────────
export function CurrentNWChart({ inputs }) {
  const stopY     = Number(inputs?.income_stop_year ?? 30);
  const midRate   = Number(inputs?.return_rate ?? 8);
  const r         = midRate / 100;
  const baseExp   = Number(inputs?.monthly_expense ?? 0);
  const inflation = Number(inputs?.inflation_rate ?? 6);
  const currentNW = Number(inputs?.current_networth ?? 0);

  // Expense-only corpus: how much you need to fund ALL future expenses from corpus alone
  // (independent of income — income is shown separately on the chart)
  const requiredCorpus = useMemo(
    () => (inputs ? calcExpenseOnlyCorpus(inputs, midRate) : 0),
    [inputs, midRate],
  );

  const data = useMemo(() => {
    if (!inputs) return [];
    const rows = [];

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
      'Net Worth':       Math.round(currentNW),
      'Annual Expenses': Math.round(annualExpense(0, baseExp, inflation)),
    });

    let nw = currentNW; // NOT clamped — debt compounding + income surplus paying it off is correct
    for (let y = 1; y <= stopY; y++) {
      const expense      = annualExpense(y, baseExp, inflation);
      const income       = annualIncome(y, inputs);
      const bigExpAtYear = bigExpMap[y] || 0;
      const bigIncAtYear = bigIncMap[y] || 0;

      // When nw < 0 (debt): nw*(1+r) makes debt grow; income surplus reduces it.
      // This is correct: positive NW compounds as investments, negative NW compounds as debt.
      // If income > expense, surplus pays down debt and eventually NW turns positive — intended.
      nw = nw * (1 + r) - (expense - income) - bigExpAtYear + bigIncAtYear;
      rows.push({
        year: y,
        'Net Worth':       Math.round(nw),
        'Annual Expenses': Math.round(annualExpense(y, baseExp, inflation) + bigExpAtYear),
      });
    }
    return rows;
  }, [inputs, currentNW, r, stopY, baseExp, inflation]);

  // Freedom year: first year when portfolio returns alone cover all expenses
  // i.e. nw * return_rate >= annual_expense
  const freedomYear = useMemo(() => {
    for (const row of data) {
      if (row.year === 0) continue;
      const exp = annualExpense(row.year, baseExp, inflation);
      if (row['Net Worth'] * r >= exp) return row.year;
    }
    return null;
  }, [data, r, baseExp, inflation]);

  // Compute min NW in the data to shade the negative zone
  if (!data.length) return null;

  const gap = requiredCorpus - currentNW;
  const isAboveRequired = currentNW >= requiredCorpus;

  return (
    <div className="card space-y-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
            <span>💰</span> Your Current Net Worth vs Expenses — {stopY}-Year Outlook
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Starting from {formatCompact(currentNW)} · {midRate}% return · {inflation}% inflation
            {currentNW < 0 && <span className="text-slate-400 ml-1">(currently in debt — income surplus will pay it down over time)</span>}
          </p>
        </div>
        <div className={`text-right rounded-xl px-4 py-2 border ${isAboveRequired ? 'bg-green-950/50 border-green-700' : 'bg-red-950/50 border-red-800'}`}>
          <p className="text-xs text-slate-400">Required Corpus</p>
          <p className={`text-2xl font-extrabold leading-tight ${isAboveRequired ? 'text-green-400' : 'text-red-400'}`}>
            {formatCompact(requiredCorpus)}
          </p>
          <p className="text-xs text-slate-400">
            {isAboveRequired ? '✓ Enough to cover all expenses' : `Short by ${formatCompact(gap)}`}
          </p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <YAxis tickFormatter={formatCompact} tick={{ fill: '#94a3b8', fontSize: 11 }} width={80} />
          <XAxis
            dataKey="year"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            label={{ value: 'Years from now', position: 'insideBottomRight', offset: -5, fill: '#64748b', fontSize: 11 }}
          />
          <Tooltip content={<DualTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8', paddingTop: 8 }} />

          {/* ₹0 baseline */}
          <ReferenceLine y={0} stroke="#334155" strokeDasharray="3 3" />

          {/* Financial freedom crossover */}
          {freedomYear != null && (
            <ReferenceLine
              x={freedomYear}
              stroke="#fbbf24" strokeDasharray="4 2"
              label={{ value: `🏁 Freedom Yr ${freedomYear}`, fill: '#fbbf24', fontSize: 10, position: 'insideTopLeft' }}
            />
          )}

          <Line
            type="monotone" dataKey="Net Worth"
            stroke="#818cf8"
            strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone" dataKey="Annual Expenses"
            stroke="#f87171" strokeWidth={2} dot={false} strokeDasharray="4 2"
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-5 justify-center text-xs text-slate-400 pt-1 border-t border-slate-800">
        <span><span className="text-indigo-400 font-semibold">━━ Net Worth</span> — starting from your current {formatCompact(currentNW)}</span>
        <span><span className="text-red-400 font-semibold">╌╌ Annual Expenses</span> — inflation-adjusted</span>
        {currentNW < 0 && <span className="text-slate-500">Net worth is negative today — income surplus will gradually bring it above zero</span>}
        {freedomYear != null
          ? <span className="text-yellow-400">🏁 Returns cover expenses from year {freedomYear}</span>
          : <span className="text-slate-500">Freedom not reached within {stopY}-yr horizon at current trajectory</span>
        }
      </div>
    </div>
  );
}

// ─── Chart 3 (rendered last): Expense-Only Corpus Depletion ──────────────
// Idea: start with the lump-sum needed to fund EVERY expense from corpus alone
// (income is completely ignored). The corpus compounds at the return rate and
// is drawn down by inflation-adjusted expenses each year. It reaches ≈₹0 at
// year N by construction. It can NEVER go negative.
export function IncomeExpenseChart({ inputs }) {
  const stopY    = Number(inputs?.income_stop_year ?? 30);
  const midRate  = Number(inputs?.return_rate ?? 8);
  const r        = midRate / 100;
  const baseExp  = Number(inputs?.monthly_expense ?? 0);
  const inflation = Number(inputs?.inflation_rate ?? 6);

  // Expense-only corpus: Σ expense_y / (1+r)^y — no income dependency
  const requiredCorpus = useMemo(
    () => (inputs ? calcExpenseOnlyCorpus(inputs, midRate) : 0),
    [inputs, midRate],
  );

  const data = useMemo(() => {
    if (!inputs) return [];
    const rows = [];

    // Build year-keyed maps for big expenses AND big incomes
    // Regular monthly income is excluded — only one-off events are factored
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
      'Corpus Balance':  Math.round(requiredCorpus),
      'Annual Expenses': Math.round(annualExpense(0, baseExp, inflation)),
    });

    // Simulation: corpus compounds, expenses withdrawn, big income windfalls added.
    // Regular monthly income is NOT added — income-independent by design.
    // Result: corpus reaches exactly ₹0 at year stopY (by DCF construction).
    let nw = requiredCorpus;
    for (let y = 1; y <= stopY; y++) {
      const expense      = annualExpense(y, baseExp, inflation);
      const bigExpAtYear = bigExpMap[y] || 0;
      const bigIncAtYear = bigIncMap[y] || 0;

      // corpus grows by return, expenses withdrawn, big income windfalls added
      nw = nw * (1 + r) - expense - bigExpAtYear + bigIncAtYear;

      rows.push({
        year: y,
        'Corpus Balance':  Math.round(nw),
        'Annual Expenses': Math.round(expense + bigExpAtYear),
      });
    }
    return rows;
  }, [inputs, requiredCorpus, r, stopY, baseExp, inflation]);

  if (!data.length) return null;

  return (
    <div className="card space-y-4">
      {/* Header */}
      <div>
        <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
          <span>📉</span> Expense-Only Corpus — Full Depletion Over {stopY} Years
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Purely expense-driven. No income considered. Corpus compounds at {midRate}% and is drawn down by inflation-adjusted expenses · ends at ₹0 at year {stopY}.
        </p>
      </div>

      {/* Chart with badge overlaid top-right */}
      <div className="relative">
        <div className="absolute top-2 right-2 z-10 text-right bg-blue-950/80 border border-blue-700 rounded-xl px-4 py-2 shadow-lg backdrop-blur-sm">
          <p className="text-xs text-slate-400">Required Corpus Today</p>
          <p className="text-3xl font-extrabold text-blue-400 leading-tight">{formatCompact(requiredCorpus)}</p>
          <p className="text-xs text-slate-400">corpus → ₹0 at year {stopY} (expense-only)</p>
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

          {/* Horizon year — corpus reaches ₹0 here */}
          <ReferenceLine
            x={stopY}
            stroke="#f87171" strokeDasharray="5 3"
            label={{ value: `Yr ${stopY}: end`, fill: '#f87171',
                     fontSize: 10, position: 'insideTopLeft' }}
          />

          {/* Corpus Balance — large area */}
          <Area
            type="monotone" dataKey="Corpus Balance"
            stroke="#60a5fa" fill="url(#nwGrad)"
            strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}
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
      </div>

      <div className="flex flex-wrap gap-5 justify-center text-xs text-slate-400 pt-1 border-t border-slate-800">
        <span><span className="text-blue-400 font-semibold">━━ Corpus Balance</span> — starts at expense-only corpus, depletes to ₹0 at year {stopY}</span>
        <span className="text-slate-600 italic">Income-independent — shows how much corpus you need to fund all expenses without any salary</span>
        <span><span className="text-red-400 font-semibold">╌╌ Annual Expenses</span> — inflation-adjusted (spikes at big-expense years)</span>
      </div>
    </div>
  );
}

// ─── Chart 2 (rendered second): Comparative Net Worth — 9 Scenarios ───────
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
  const currentNW = Number(inputs?.current_networth ?? 0);

  const { chartData, lines, freedomInfos } = useMemo(() => {
    if (!inputs) return { chartData: [], lines: [], freedomInfos: [] };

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
    // Track per-scenario freedom year with color for individual markers
    const freedomInfos = [];

    for (const ret of COMP_RETURNS) {
      for (const inf of COMP_INFLATIONS) {
        const key   = `R${ret}_I${inf}`;
        const label = `${ret}% ret, ${inf}% inf`;
        const r     = ret / 100;
        const overrideInputs = { ...inputs, inflation_rate: inf };

        // Start from current net worth — NOT the required corpus
        let nw = currentNW;
        const yearlyNW = new Array(stopY + 1);
        yearlyNW[0] = currentNW;

        let scenarioFreedomYear = null;

        for (let y = 1; y <= stopY; y++) {
          const expense      = annualExpense(y, baseExp, inf);
          const income       = annualIncome(y, overrideInputs);
          const bigExpAtYear = bigExpMap[y] || 0;
          const bigIncAtYear = bigIncMap[y] || 0;

          nw = nw * (1 + r) - (expense - income) - bigExpAtYear + bigIncAtYear;
          // No clamp — allow negative
          yearlyNW[y] = Math.round(nw);

          // Freedom: first year returns alone exceed expenses (requires positive NW)
          if (scenarioFreedomYear === null && nw > 0 && nw * r >= annualExpense(y, baseExp, inf)) {
            scenarioFreedomYear = y;
          }
        }

        const color = RETURN_COLORS[ret][INF_SHADE[inf]];
        if (scenarioFreedomYear !== null) {
          freedomInfos.push({ key, color, year: scenarioFreedomYear, label });
        }

        scenarioLines.push({ key, label, yearlyNW, color, dash: INF_DASHES[inf], freedomYear: scenarioFreedomYear });
      }
    }

    // Build chart data array
    const data = [];
    for (let y = 0; y <= stopY; y++) {
      const row = { year: y };
      scenarioLines.forEach(({ key, yearlyNW: nwArr }) => {
        row[key] = nwArr[y] ?? 0;
      });
      data.push(row);
    }

    return { chartData: data, lines: scenarioLines, freedomInfos };
  }, [inputs, stopY, baseExp, currentNW]);

  if (!inputs) return null;

  return (
    <div className="card space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
          <span>🌡️</span> Net Worth Comparison — 9 Scenarios
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Fixed grid: returns 10/11/12% × inflation 6/7/8%. All lines start from your current net worth of{' '}
          <span className="text-slate-300 font-semibold">{formatCompact(currentNW)}</span>.
          Net worth can go negative if corpus is insufficient.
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

          {/* Individual freedom year dot on each scenario line — rendered before lines so dots appear on top */}
          {lines.map(({ key, color, dash, freedomYear }) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={color}
              strokeWidth={1.8}
              strokeDasharray={dash}
              isAnimationActive={false}
              dot={(props) => {
                const { cx, cy, payload } = props;
                if (freedomYear == null || payload.year !== freedomYear) return null;
                return (
                  <g key={`fd-${key}`}>
                    <circle cx={cx} cy={cy} r={6} fill={color} stroke="#0f172a" strokeWidth={2} />
                    <circle cx={cx} cy={cy} r={3} fill="#fbbf24" />
                  </g>
                );
              }}
              activeDot={{ r: 4 }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-x-6 gap-y-1 pt-2 border-t border-slate-800 text-xs text-slate-500">
        <span>All 9 lines start from your current net worth of {formatCompact(currentNW)}</span>
        <span>Higher return → higher net worth (same color family)</span>
        <span>Higher inflation → faster depletion (darker shade, dashed)</span>
        {freedomInfos.length > 0
          ? <span className="text-yellow-400">🏁 Each dot on a line = that scenario's financial freedom year (returns cover expenses). Range: yr {Math.min(...freedomInfos.map(f => f.year))}–{Math.max(...freedomInfos.map(f => f.year))}</span>
          : <span>Freedom not reached within {stopY}-yr horizon across all 9 scenarios</span>
        }
      </div>
    </div>
  );
}
