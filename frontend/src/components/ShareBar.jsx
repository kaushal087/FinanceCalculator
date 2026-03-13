import React, { useState } from 'react';
import { encodeStateToURL } from '../utils/url';
import { formatINR, formatCompact } from '../utils/format';

const CURRENT_YEAR = new Date().getFullYear();

function fmt(n) { return Number(n).toLocaleString('en-IN'); }

function buildSummaryText(inputs, results) {
  if (!results) return '';

  const entries = Object.entries(results).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (entries.length === 0) return '';

  const [, data] = entries[0];

  const currentAge     = Number(inputs.current_age)      || 0;
  const lifeExpectancy = Number(inputs.life_expectancy)   || 0;
  const horizonYears   = Number(inputs.income_stop_year)  || 0;
  const endYear        = CURRENT_YEAR + horizonYears;

  // Monthly surplus/deficit today
  const monthlySurplus = (Number(inputs.monthly_income) - Number(inputs.monthly_expense));
  const surplusLabel   = monthlySurplus >= 0
    ? `+₹${fmt(monthlySurplus)}/mo surplus`
    : `-₹${fmt(Math.abs(monthlySurplus))}/mo deficit`;

  // Freedom year estimate (first chart logic: crossover_year gives the year index)
  const freedomYearOffset = data.crossover_year;
  const freedomCalYear    = freedomYearOffset != null ? CURRENT_YEAR + freedomYearOffset : null;
  const freedomAge        = freedomCalYear != null ? currentAge + freedomYearOffset : null;

  // Savings rate
  const annualIncome  = Number(inputs.monthly_income) * 12;
  const savingsRate   = annualIncome > 0
    ? Math.round((monthlySurplus * 12 / annualIncome) * 100)
    : null;

  // Income growth label
  const incomeGrowthLabel =
    inputs.income_growth_type === 'percentage'
      ? `${inputs.income_growth_value}% p.a. (compounded)`
      : `₹${fmt(Number(inputs.income_growth_value) * 12)}/yr fixed hike`;

  // Big expense/income summaries
  const bigExpenses = inputs.big_expenses ?? [];
  const bigIncomes  = inputs.big_incomes  ?? [];
  const emis        = inputs.emis         ?? [];

  const lines = [
    `💰 Financial Freedom Summary`,
    `${'─'.repeat(46)}`,
    `  Generated: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
    ...(currentAge      ? [`  Age: ${currentAge} → planning until ${lifeExpectancy} (${horizonYears} years, ends ${endYear})`] : []),
    '',

    `📊 Today's Snapshot`,
    `  Monthly Income:   ₹${fmt(inputs.monthly_income)}`,
    `  Monthly Expense:  ₹${fmt(inputs.monthly_expense)}${emis.length > 0 ? ` + EMIs` : ''}`,
    `  Cash Flow:        ${surplusLabel}`,
    ...(savingsRate !== null ? [`  Savings Rate:     ${savingsRate}%`] : []),
    ...(Number(inputs.current_networth) !== 0
      ? [`  Net Worth Today:  ₹${fmt(inputs.current_networth)} (${Number(inputs.current_networth) < 0 ? 'in debt' : 'invested/saved'})`]
      : []),
    '',

    `⚙️  Assumptions`,
    `  Return Rate:      ${data.return_rate}%`,
    `  Inflation:        ${data.inflation_rate}%`,
    `  Real Return:      ${data.real_return > 0 ? '+' : ''}${data.real_return}% (return − inflation)`,
    `  Income Growth:    ${incomeGrowthLabel}`,
    '',

    `🎯 Corpus Needed`,
    `  Required Corpus:  ${formatINR(data.total_corpus)}`,
    `  Safe Corpus:      ${formatINR(data.safe_corpus)} (+20% buffer)`,
    ...(data.big_expense_pv > 0 ? [`  Big Expenses PV:  ${formatCompact(data.big_expense_pv)} (reduces corpus)`] : []),
    ...(data.big_income_pv  > 0 ? [`  Windfall PV:      ${formatCompact(data.big_income_pv)} (reduces corpus need)`] : []),
    '',

    `🏁 Freedom Outlook`,
    ...(freedomCalYear != null
      ? [
          `  Income covers expenses from: ${freedomCalYear}${freedomAge ? ` (age ${freedomAge})` : ''}`,
          `  Years to freedom: ${freedomYearOffset}`,
        ]
      : [`  Income crossover: not reached within the ${horizonYears}-year horizon`]),
    `  Viability: ${data.viability}`,
    '',

    // EMIs
    ...(emis.length > 0 ? [
      `📋 EMIs (${emis.length})`,
      ...emis.map((e) =>
        `  ${e.label || 'Unnamed'}: ₹${fmt(e.amount)}/mo · ${CURRENT_YEAR + e.from_year}–${CURRENT_YEAR + e.to_year}`
      ),
      '',
    ] : []),

    // Big expenses
    ...(bigExpenses.length > 0 ? [
      `💸 Big Expenses (${bigExpenses.length})`,
      ...bigExpenses.map((e) =>
        `  ${e.name || 'Unnamed'}: ₹${fmt(e.amount)} in ${CURRENT_YEAR + e.year}`
      ),
      '',
    ] : []),

    // Big incomes
    ...(bigIncomes.length > 0 ? [
      `💵 Windfalls (${bigIncomes.length})`,
      ...bigIncomes.map((i) =>
        `  ${i.name || 'Unnamed'}: ₹${fmt(i.amount)} in ${CURRENT_YEAR + i.year}`
      ),
      '',
    ] : []),

    `${'─'.repeat(46)}`,
    `https://proud-pond-050920900.1.azurestaticapps.net/`,
  ].filter((l) => l !== null);

  return lines.join('\n');
}

export default function ShareBar({ inputs, results }) {
  const [copied, setCopied] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);

  const handleCopyURL = () => {
    const url = encodeStateToURL(inputs);
    window.history.replaceState({}, '', url);
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleCopySummary = () => {
    const text = buildSummaryText(inputs, results);
    navigator.clipboard.writeText(text).then(() => {
      setSummaryCopied(true);
      setTimeout(() => setSummaryCopied(false), 2000);
    });
  };

  return (
    <div className="hidden sm:flex items-center gap-3 flex-wrap">
      <button
        onClick={handleCopyURL}
        className="btn-secondary flex items-center gap-1.5 text-xs"
        title="Copy shareable URL with all your inputs"
      >
        <span>🔗</span>
        {copied ? 'URL Copied!' : 'Share URL'}
      </button>
      <button
        onClick={handleCopySummary}
        className="flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white font-medium px-4 py-2 rounded-lg text-xs transition-colors"
        title="Copy a plain-text summary of your results"
      >
        <span>📋</span>
        {summaryCopied ? 'Copied!' : 'Copy Summary'}
      </button>
    </div>
  );
}
