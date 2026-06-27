import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  ComposedChart, Area, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { formatCompact, formatINR } from '../utils/format';
import InfoTip from './InfoTip';
import { useTheme } from '../context/ThemeContext';
import {
  annualIncomeWithResets,
  annualExpense,
  annualExpenseWithResets,
  annualEmiAtYear,
  calcRequiredCorpusRaw,
  calcRequiredCorpus,
  calcExpenseOnlyCorpus,
  buildYearMap,
  getReturnRateAtYear,
} from '../utils/calc';

const CURRENT_YEAR = new Date().getFullYear();

// ─── Shared UI ───────────────────────────────────────────────────────────
// Reads CSS custom properties set by the active theme so Recharts SVG props
// (which can’t be styled via Tailwind classes) always match the current theme.
function useChartTheme() {
  const { theme } = useTheme();
  return useMemo(() => {
    const s = getComputedStyle(document.documentElement);
    const get = (v) => s.getPropertyValue(v).trim();
    return {
      grid:      get('--chart-grid'),
      tick:      get('--chart-tick'),
      label:     get('--chart-label'),
      legend:    get('--chart-legend'),
      ref0:      get('--chart-ref-0'),
      dotStroke: get('--chart-dot-str'),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
}
function useClampToViewport() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.style.transform = '';
      const { right, left } = el.getBoundingClientRect();
      const MARGIN = 8;
      const vw = window.innerWidth;
      if (right > vw - MARGIN) {
        el.style.transform = `translateX(${-(right - (vw - MARGIN))}px)`;
      } else if (left < MARGIN) {
        el.style.transform = `translateX(${MARGIN - left}px)`;
      }
    });
  });
  return ref;
}

function DualTooltip({ active, payload, label }) {
  const ref = useClampToViewport();
  if (!active || !payload || !payload.length) return null;
  return (
    <div ref={ref} className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-xs min-w-[200px]">
      <p className="font-bold text-slate-200 mb-2">{CURRENT_YEAR + Number(label)}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }} className="mb-0.5">
          {p.name}: {formatINR(p.value)}
        </p>
      ))}
    </div>
  );
}

// ─── Sparkle burst effect (rendered to the LEFT of a box) ──────────────
function SparklesBurst({ type, visible }) {
  const isGained = type === 'gained';

  const particles = isGained
    ? [
        { char: '✦', tx: -58, ty: -22, delay: 0,   color: '#fbbf24', size: 15 },
        { char: '✧', tx: -62, ty:   0, delay: 55,  color: '#86efac', size: 13 },
        { char: '✸', tx: -55, ty:  22, delay: 110, color: '#fde68a', size: 14 },
        { char: '★', tx: -42, ty: -32, delay: 30,  color: '#6ee7b7', size: 12 },
        { char: '✦', tx: -42, ty:  32, delay: 80,  color: '#fcd34d', size: 11 },
        { char: '✧', tx: -28, ty: -18, delay: 140, color: '#a7f3d0', size: 13 },
        { char: '✸', tx: -28, ty:  18, delay: 20,  color: '#fbbf24', size: 10 },
        { char: '★', tx: -48, ty:   8, delay: 100, color: '#86efac', size: 12 },
      ]
    : [
        { char: '•', tx: -12, ty:  32, delay: 0,   color: '#f87171', size: 15 },
        { char: '✕', tx: -28, ty:  36, delay: 50,  color: '#fca5a5', size: 13 },
        { char: '•', tx:  -6, ty:  44, delay: 100, color: '#ef4444', size: 14 },
        { char: '✕', tx: -20, ty:  26, delay: 30,  color: '#fca5a5', size: 12 },
        { char: '•', tx: -35, ty:  30, delay: 80,  color: '#f87171', size: 13 },
        { char: '✕', tx: -10, ty:  48, delay: 60,  color: '#ef4444', size: 13 },
        { char: '•', tx: -40, ty:  42, delay: 110, color: '#fca5a5', size: 11 },
        { char: '✕', tx: -50, ty:  28, delay: 20,  color: '#f87171', size: 12 },
      ];

  return (
    <div
      className={`absolute pointer-events-none transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ right: 'calc(100% - 40px)', top: '50%', width: '80px', height: '90px', transform: 'translateY(-50%)', zIndex: 10 }}
    >
      <style>{`
        @keyframes ff-spark {
          0%   { transform: translate(0px,0px) scale(1.2); opacity: 1; }
          60%  { opacity: 1; }
          100% { transform: translate(var(--ff-tx),var(--ff-ty)) scale(0); opacity: 0; }
        }
        @keyframes ff-droop {
          0%   { transform: translate(0px,0px) scale(1); opacity: 1; }
          100% { transform: translate(var(--ff-tx),var(--ff-ty)) scale(0.2); opacity: 0; }
        }
      `}</style>
      {particles.map((p, i) => (
        <span
          key={i}
          style={{
            position: 'absolute',
            right: '6px',
            top: '50%',
            fontSize: `${p.size}px`,
            color: p.color,
            lineHeight: 1,
            animation: `${
              isGained ? 'ff-spark' : 'ff-droop'
            } 1.1s ease-out ${p.delay}ms forwards`,
            '--ff-tx': `${p.tx}px`,
            '--ff-ty': `${p.ty}px`,
          }}
        >
          {p.char}
        </span>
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
  const currentNW = Number(inputs?.current_networth ?? 0);  const chartTheme = useChartTheme();
  // Expense-only corpus: how much you need to fund ALL future expenses from corpus alone
  // (independent of income — income is shown separately on the chart)
  const requiredCorpus = useMemo(
    () => (inputs ? calcExpenseOnlyCorpus(inputs, midRate) : 0),
    [inputs, midRate],
  );

  const data = useMemo(() => {
    if (!inputs) return [];
    const rows = [];

    const bigExpMap = buildYearMap(inputs.big_expenses);
    const bigIncMap = buildYearMap(inputs.big_incomes);

    rows.push({
      year: 0,
      'Net Worth':       Math.round(currentNW),
      'Annual Expenses': Math.round(annualExpenseWithResets(0, baseExp, inflation, inputs.expense_resets, inputs.inflation_rate_resets) + annualEmiAtYear(0, inputs.emis)),
    });

    let nw = currentNW;
    for (let y = 1; y <= stopY; y++) {
      const expense      = annualExpenseWithResets(y, baseExp, inflation, inputs.expense_resets, inputs.inflation_rate_resets) + annualEmiAtYear(y, inputs.emis);
      const income       = annualIncomeWithResets(y, inputs, inputs.income_resets);
      const bigExpAtYear = bigExpMap[y] || 0;
      const bigIncAtYear = bigIncMap[y] || 0;

      const rAtYear = getReturnRateAtYear(y, midRate, inputs.return_rate_resets) / 100;
      nw = nw * (1 + rAtYear) - (expense - income) - bigExpAtYear + bigIncAtYear;
      rows.push({
        year: y,
        'Net Worth':       Math.round(nw),
        'Annual Expenses': Math.round(expense + bigExpAtYear),
      });
    }
    return rows;
  }, [inputs, currentNW, r, stopY, baseExp, inflation]);

  // Freedom year: first year when net worth covers all remaining expenses (finite DCF).
  // Consistent with the Required Corpus box which uses calcExpenseOnlyCorpus (finite PV sum).
  // If already free at year 0, return 0 immediately so the box and the line agree.
  const realR = r - inflation / 100; // real return (decimal, used as fallback perpetuity check)
  const freedomYear = useMemo(() => {
    // Already free today — matches the "Financially Free Now" box condition
    if (currentNW > 0 && requiredCorpus > 0 && currentNW >= requiredCorpus) return 0;
    if (realR <= 0) return null;
    for (const row of data) {
      if (row.year === 0) continue; // year-0 already handled above
      const exp = annualExpenseWithResets(row.year, baseExp, inflation, inputs.expense_resets, inputs.inflation_rate_resets) + annualEmiAtYear(row.year, inputs.emis);
      const rAtYear = getReturnRateAtYear(row.year, midRate, inputs.return_rate_resets) / 100;
      const infAtYear = inputs.inflation_rate_resets?.length > 0
        ? (() => { const applicable = inputs.inflation_rate_resets.filter(r => Number(r.year) > 0 && Number(r.year) <= row.year); return applicable.length > 0 ? applicable.reduce((best, r) => Number(r.year) > Number(best.year) ? r : best).inflation_rate / 100 : inflation / 100; })()
        : inflation / 100;
      const realRAtYear = rAtYear - infAtYear;
      if (realRAtYear <= 0) continue;
      if (row['Net Worth'] > 0 && row['Net Worth'] * realRAtYear >= exp) return row.year;
    }
    return null;
  }, [data, realR, baseExp, inflation, inputs, currentNW, requiredCorpus, midRate]);

  // Freedom status effect — must be before any early return (Rules of Hooks)
  // null = not yet evaluated, true = free, false = not free
  const wasFreeRef = useRef(null);
  const [effect, setEffect] = useState(null);       // null | 'gained' | 'lost'
  const [effectKey, setEffectKey] = useState(0);    // bumped each time a new trigger fires
  const [effectVisible, setEffectVisible] = useState(false);

  // DETECTION: watches the values, sets effect type + bumps key
  useEffect(() => {
    const isFree = currentNW > 0 && requiredCorpus > 0 && currentNW >= requiredCorpus;
    const prev = wasFreeRef.current;

    let type = null;
    if ((prev === null || prev === false) && isFree === true) type = 'gained';
    else if (prev === true && isFree === false) type = 'lost';

    wasFreeRef.current = isFree;
    if (!type) return;

    setEffect(type);
    setEffectKey((k) => k + 1);
  }, [currentNW, requiredCorpus]); // eslint-disable-line react-hooks/exhaustive-deps

  // ANIMATION: only re-runs when effectKey bumps — NOT tied to typing deps
  // so timers are never cancelled mid-flight by the user typing more values
  useEffect(() => {
    if (!effect) return;
    setEffectVisible(true);
    const hide  = setTimeout(() => setEffectVisible(false), 1400);
    const clear = setTimeout(() => setEffect(null), 1900);
    return () => { clearTimeout(hide); clearTimeout(clear); };
  }, [effectKey]); // eslint-disable-line react-hooks/exhaustive-deps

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
            <InfoTip wide text={<>
              <p className="font-semibold text-white mb-1">What this chart shows</p>
              <p className="mb-1">Your <span className="text-indigo-300 font-medium">net worth</span> grows over time as you save your income surplus (income minus expenses). The <span className="text-orange-300 font-medium">annual expense</span> line shows what you'll need to spend each year after inflation.</p>
              <p className="mb-1"><span className="text-green-300 font-medium">Financial freedom</span> is reached when your net worth is large enough that its investment returns alone can cover your expenses — you no longer need a salary.</p>
              <p className="mb-1">The <span className="text-yellow-300 font-medium">Required Corpus</span> badge shows the lump sum needed today to sustain your lifestyle for {stopY} years.</p>
              <p className="text-slate-400">A vertical dashed line marks the year your net worth is predicted to cross the required corpus (your freedom year).</p>
            </>} />
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Starting from {formatCompact(currentNW)} · {midRate}% return · {inflation}% inflation
            {currentNW < 0 && <span className="text-slate-400 ml-1">(currently in debt — income surplus will pay it down over time)</span>}
          </p>
        </div>
        <div className="relative">
          {effect && <SparklesBurst type={effect} visible={effectVisible} />}
          <div className={`text-right rounded-xl px-4 py-2 border w-44 ${isAboveRequired ? 'bg-green-950/50 border-green-700' : 'bg-red-950/50 border-red-800'}`}>
            <p className="text-xs text-slate-400">FIRE Corpus Needed Today</p>
            <p className={`text-2xl font-extrabold leading-tight ${isAboveRequired ? 'text-green-400' : 'text-red-400'}`}>
              {formatCompact(requiredCorpus)}
            </p>
            <p className="text-xs text-slate-500">
              {isAboveRequired ? 'Financially Free Now' : `Short by ${formatCompact(gap)}`}
            </p>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={680}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} />
          <YAxis tickFormatter={formatCompact} tick={{ fill: chartTheme.tick, fontSize: 13 }} width={80} />
          <XAxis
            dataKey="year"
            tick={{ fill: chartTheme.tick, fontSize: 13 }}
            tickFormatter={(val) => String(CURRENT_YEAR + val)}
            label={{ value: 'Year', position: 'insideBottomRight', offset: -5, fill: chartTheme.label, fontSize: 13 }}
          />
          <Tooltip content={<DualTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: chartTheme.legend, paddingTop: 8 }} />

          {/* ₹0 baseline */}
          <ReferenceLine y={0} stroke={chartTheme.ref0} strokeDasharray="3 3" />

          {/* Financial freedom crossover */}
          {freedomYear != null && (
            <ReferenceLine
              x={freedomYear}
              stroke="#f59e0b" strokeWidth={2.5} strokeDasharray="6 3"
              label={{ value: `🏁 Freedom ${CURRENT_YEAR + freedomYear}`, fill: '#f59e0b', fontSize: 13, fontWeight: 700, position: 'insideTopLeft' }}
            />
          )}

          <Line
            type="monotone" dataKey="Net Worth"
            stroke="#818cf8"
            strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}
            isAnimationActive={true} animationDuration={500} animationEasing="ease-out"
            label={(props) => {
              const { index, x, y, value } = props;
              if (index !== data.length - 1) return null;
              return (
                <text x={x - 6} y={y - 8} fill="#818cf8" fontSize={11} fontWeight={600} textAnchor="end">
                  {formatCompact(value)}
                </text>
              );
            }}
          />
          <Line
            type="monotone" dataKey="Annual Expenses"
            stroke="#f87171" strokeWidth={2} dot={false} strokeDasharray="4 2"
            isAnimationActive={true} animationDuration={500} animationEasing="ease-out"
            label={(props) => {
              const { index, x, y, value } = props;
              if (index !== data.length - 1) return null;
              return (
                <text x={x - 6} y={y - 8} fill="#f87171" fontSize={11} fontWeight={600} textAnchor="end">
                  {formatCompact(value)}
                </text>
              );
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-5 justify-center text-xs text-slate-400 pt-1 border-t border-slate-800">
        <span><span className="text-indigo-400 font-semibold">━━ Net Worth</span> — starting from your current {formatCompact(currentNW)}</span>
        <span><span className="text-red-400 font-semibold">╌╌ Annual Expenses</span> — inflation-adjusted</span>
        {currentNW < 0 && <span className="text-slate-500">Net worth is negative today — income surplus will gradually bring it above zero</span>}
        {freedomYear != null
          ? <span className="text-yellow-400">🏁 Returns cover expenses from {CURRENT_YEAR + freedomYear}</span>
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
  const chartTheme = useChartTheme();

  // Expense-only corpus: Σ expense_y / (1+r)^y — no income dependency
  const requiredCorpus = useMemo(
    () => (inputs ? calcExpenseOnlyCorpus(inputs, midRate) : 0),
    [inputs, midRate],
  );

  const data = useMemo(() => {
    if (!inputs) return [];
    const rows = [];

    // Build year-keyed maps — regular monthly income excluded by design
    const bigExpMap = buildYearMap(inputs.big_expenses);
    const bigIncMap = buildYearMap(inputs.big_incomes);

    rows.push({
      year: 0,
      'Corpus Balance':  Math.round(requiredCorpus),
      'Annual Expenses': Math.round(annualExpenseWithResets(0, baseExp, inflation, inputs.expense_resets, inputs.inflation_rate_resets) + annualEmiAtYear(0, inputs.emis)),
    });

    // Simulation: corpus compounds, expenses withdrawn, big income windfalls added.
    // Regular monthly income is NOT added — income-independent by design.
    // Result: corpus reaches exactly ₹0 at year stopY (by DCF construction).
    let nw = requiredCorpus;
    for (let y = 1; y <= stopY; y++) {
      const expense      = annualExpenseWithResets(y, baseExp, inflation, inputs.expense_resets, inputs.inflation_rate_resets) + annualEmiAtYear(y, inputs.emis);
      const bigExpAtYear = bigExpMap[y] || 0;
      const bigIncAtYear = bigIncMap[y] || 0;

      const rAtYear = getReturnRateAtYear(y, midRate, inputs.return_rate_resets) / 100;
      nw = nw * (1 + rAtYear) - expense - bigExpAtYear + bigIncAtYear;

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
      {/* Header + corpus badge */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
            <span>📉</span> Expense-Only Corpus — Full Depletion Over {stopY} Years
            <InfoTip wide text={<>
              <p className="font-semibold text-white mb-1">What this chart shows</p>
              <p className="mb-1">This is a <span className="text-blue-300 font-medium">worst-case retirement model</span>: imagine you stop earning income today and live purely off a lump-sum corpus. How big does that corpus need to be to last exactly {stopY} years?</p>
              <p className="mb-1">The <span className="text-blue-300 font-medium">Corpus Balance</span> line starts at the required amount and depletes year by year as expenses are withdrawn. It reaches ₹0 at {CURRENT_YEAR + stopY} by design.</p>
              <p className="mb-1">The <span className="text-orange-300 font-medium">Annual Expenses</span> line rises over time due to inflation — showing why you need a bigger corpus than you might expect.</p>
              <p className="text-slate-400">One-off big expenses reduce the corpus faster; windfalls (like a property sale) slow the depletion. Both are reflected here.</p>
            </>} />
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Corpus needed if you earn no regular income — funds all expenses until {CURRENT_YEAR + stopY}.
          </p>
        </div>
        <div className="text-right bg-blue-950/50 border border-blue-700 rounded-xl px-4 py-2">
          <p className="text-xs text-slate-400">FIRE Corpus Needed Today</p>
          <p className="text-3xl font-extrabold text-blue-400 leading-tight">{formatCompact(requiredCorpus)}</p>
          <p className="text-xs text-slate-400">corpus → ₹0 at {CURRENT_YEAR + stopY} (expense-only)</p>
        </div>
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={380}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
          <defs>
            <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#60a5fa" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#60a5fa" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} />

          {/* Single shared Y-axis (all values in ₹) */}
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: chartTheme.tick, fontSize: 13 }} width={80}
          />
          <XAxis
            dataKey="year"
            tick={{ fill: chartTheme.tick, fontSize: 13 }}
            tickFormatter={(val) => String(CURRENT_YEAR + val)}
            label={{ value: 'Year', position: 'insideBottomRight',
                     offset: -5, fill: chartTheme.label, fontSize: 13 }}
          />
          <Tooltip content={<DualTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: chartTheme.legend, paddingTop: 8 }} />

          {/* ₹0 baseline */}
          <ReferenceLine y={0} stroke={chartTheme.ref0} strokeDasharray="2 2" />

          {/* Horizon year — corpus reaches ₹0 here */}
          <ReferenceLine
            x={stopY}
            stroke="#f87171" strokeDasharray="5 3"
            label={{ value: `End ${CURRENT_YEAR + stopY}`, fill: '#f87171',
                     fontSize: 10, position: 'insideTopLeft' }}
          />

          {/* Corpus Balance — large area */}
          <Area
            type="monotone" dataKey="Corpus Balance"
            stroke="#60a5fa" fill="url(#nwGrad)"
            strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}
            isAnimationActive={true} animationDuration={500} animationEasing="ease-out"
          />
          {/* Annual Expenses */}
          <Line
            type="monotone" dataKey="Annual Expenses"
            stroke="#f87171" strokeWidth={2} dot={false} strokeDasharray="4 2"
            isAnimationActive={true} animationDuration={500} animationEasing="ease-out"
          />
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex flex-wrap gap-5 justify-center text-xs text-slate-400 pt-1 border-t border-slate-800">
        <span><span className="text-blue-400 font-semibold">━━ Corpus Balance</span> — starts at expense-only corpus, depletes to ₹0 at {CURRENT_YEAR + stopY}</span>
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

function CompTooltip({ active, payload, label, lines }) {
  const ref = useClampToViewport();
  if (!active || !payload || !payload.length) return null;

  // Build lookup: key → line metadata
  const lineMap = {};
  (lines || []).forEach((l) => { lineMap[l.key] = l; });

  const hoverYear = Number(label);

  // Sort by freedom year ascending (null/never → Infinity), tiebreak by value descending
  const sorted = [...payload].sort((a, b) => {
    const fyA = lineMap[a.name]?.freedomYear ?? Infinity;
    const fyB = lineMap[b.name]?.freedomYear ?? Infinity;
    if (fyA !== fyB) return fyA - fyB;
    return (b.value ?? 0) - (a.value ?? 0);
  });

  return (
    <div ref={ref} className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-xs min-w-[290px]">
      <p className="font-bold text-slate-200 mb-1">{CURRENT_YEAR + Number(label)}</p>
      <p className="text-[10px] text-slate-500 mb-2 uppercase tracking-wide">Ranked by freedom year ↑</p>
      {sorted.map((p, idx) => {
        const line = lineMap[p.name];
        const humanLabel = line?.label ?? p.name;
        const fy = line?.freedomYear ?? null;

        let badge = null;
        if (fy !== null) {
          if (hoverYear > fy) {
            badge = <span className="ml-1 text-green-400 font-semibold whitespace-nowrap">✓ {CURRENT_YEAR + fy}</span>;
          } else if (hoverYear === fy) {
            badge = <span className="ml-1 text-blue-400 font-bold whitespace-nowrap">✓ {CURRENT_YEAR + fy}</span>;
          } else {
            badge = <span className="ml-1 text-slate-500 whitespace-nowrap">→ {CURRENT_YEAR + fy}</span>;
          }
        } else {
          badge = <span className="ml-1 text-red-500 whitespace-nowrap">✗ never</span>;
        }

        const rank = idx + 1;
        const rankColor = rank === 1 ? 'text-yellow-400' : rank === 2 ? 'text-slate-300' : rank === 3 ? 'text-amber-600' : 'text-slate-600';

        return (
          <div key={p.name} className="flex items-center gap-1.5 mb-0.5">
            <span className={`w-4 text-right font-bold shrink-0 ${rankColor}`}>{rank}.</span>
            <span className="w-2 h-2 rounded-full shrink-0 border border-slate-600" style={{ backgroundColor: p.color }} />
            <span className="flex-1 text-slate-200">{humanLabel}</span>
            <span style={{ color: p.color }} className="font-semibold">{formatCompact(p.value)}</span>
            {badge}
          </div>
        );
      })}
    </div>
  );
}

export function ComparativeNetWorthChart({ inputs }) {
  const stopY     = Number(inputs?.income_stop_year ?? 30);
  const baseExp   = Number(inputs?.monthly_expense ?? 0);
  const currentNW = Number(inputs?.current_networth ?? 0);
  const chartTheme = useChartTheme();

  const { chartData, lines, freedomInfos } = useMemo(() => {
    if (!inputs) return { chartData: [], lines: [], freedomInfos: [] };

    const bigExpMap = buildYearMap(inputs.big_expenses);
    const bigIncMap = buildYearMap(inputs.big_incomes);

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

        // Check year 0: already free today?
        const realRate0 = r - inf / 100;
        if (realRate0 > 0 && nw > 0 && nw * realRate0 >= annualExpenseWithResets(0, baseExp, inf, inputs.expense_resets) + annualEmiAtYear(0, inputs.emis)) {
          scenarioFreedomYear = 0;
        }

        for (let y = 1; y <= stopY; y++) {
          const expense      = annualExpenseWithResets(y, baseExp, inf, inputs.expense_resets) + annualEmiAtYear(y, inputs.emis);
          const income       = annualIncomeWithResets(y, overrideInputs, overrideInputs.income_resets);
          const bigExpAtYear = bigExpMap[y] || 0;
          const bigIncAtYear = bigIncMap[y] || 0;

          nw = nw * (1 + r) - (expense - income) - bigExpAtYear + bigIncAtYear;
          yearlyNW[y] = Math.round(nw);

          const realRate = r - inf / 100;
          if (scenarioFreedomYear === null && nw > 0 && realRate > 0 && nw * realRate >= annualExpenseWithResets(y, baseExp, inf, inputs.expense_resets) + annualEmiAtYear(y, inputs.emis)) {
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
          <InfoTip wide text={<>
            <p className="font-semibold text-white mb-1">What this chart shows</p>
            <p className="mb-1">You can't know exactly what returns or inflation will be. This chart plots <span className="text-slate-200 font-medium">9 possible futures</span> simultaneously using a 3×3 grid of assumptions.</p>
            <p className="mb-1"><span className="text-slate-200 font-medium">Return rates:</span> 10%, 11%, 12% (shown by <span className="text-red-300">red</span>, <span className="text-green-300">green</span>, <span className="text-blue-300">blue</span> colour families).</p>
            <p className="mb-1"><span className="text-slate-200 font-medium">Inflation rates:</span> 6%, 7%, 8% (shown by solid, dashed, dotted line styles within each colour).</p>
            <p className="mb-1">All 9 lines start from your current net worth. Lines that dip below ₹0 mean the corpus runs out before {CURRENT_YEAR + stopY} under those conditions.</p>
            <p className="text-slate-400">Use this to stress-test your plan — if even the pessimistic lines stay positive, you're in a very strong position.</p>
          </>} />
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
          <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} />
          <YAxis
            tickFormatter={formatCompact}
            tick={{ fill: chartTheme.tick, fontSize: 13 }} width={80}
          />
          <XAxis
            dataKey="year"
            tick={{ fill: chartTheme.tick, fontSize: 13 }}
            tickFormatter={(val) => String(CURRENT_YEAR + val)}
            label={{ value: 'Year', position: 'insideBottomRight',
                     offset: -5, fill: chartTheme.label, fontSize: 13 }}
          />
          <Tooltip content={<CompTooltip lines={lines} />} />
          <Legend
            formatter={(value) => {
              const line = lines.find((l) => l.key === value);
              return line ? line.label : value;
            }}
            wrapperStyle={{ fontSize: 13, color: chartTheme.legend, paddingTop: 8 }}
          />
          <ReferenceLine y={0} stroke={chartTheme.ref0} strokeDasharray="2 2" />

          {/* Individual freedom year dot on each scenario line — rendered before lines so dots appear on top */}
          {lines.map(({ key, color, dash, freedomYear }) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={color}
              strokeWidth={1.8}
              strokeDasharray={dash}
              isAnimationActive={true} animationDuration={400} animationEasing="ease-out"
              dot={(props) => {
                const { cx, cy, payload } = props;
                if (freedomYear == null || payload.year !== freedomYear) return null;
                return (
                  <g key={`fd-${key}`}>
                    <circle cx={cx} cy={cy} r={6} fill={color} stroke={chartTheme.dotStroke} strokeWidth={2} />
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
          ? <span className="text-yellow-400">🏁 Each dot on a line = that scenario's financial freedom year (returns cover expenses). Range: {CURRENT_YEAR + Math.min(...freedomInfos.map(f => f.year))}–{CURRENT_YEAR + Math.max(...freedomInfos.map(f => f.year))}</span>
          : <span>Freedom not reached within {stopY}-yr horizon across all 9 scenarios</span>
        }
      </div>
    </div>
  );
}
