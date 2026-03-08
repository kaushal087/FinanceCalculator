import React, { useState } from 'react';
import { encodeStateToURL } from '../utils/url';
import { formatINR, formatCompact } from '../utils/format';

function buildSummaryText(inputs, results) {
  if (!results) return '';

  // results is keyed by return rate string e.g. { "8": { ... } }
  const entries = Object.entries(results).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (entries.length === 0) return '';

  // Use the first (and usually only) computed scenario
  const [, data] = entries[0];

  const incomeGrowthLabel =
    inputs.income_growth_type === 'percentage'
      ? `${inputs.income_growth_value}% per year (compounded)`
      : `₹${Number(inputs.income_growth_value * 12).toLocaleString('en-IN')} per year (salary hike)`;

  const lines = [
    '💰 Financial Freedom Calculator — My Numbers',
    '─'.repeat(44),
    '',
    '📥 Inputs',
    `  Monthly Expense:       ₹${Number(inputs.monthly_expense).toLocaleString('en-IN')} (lifestyle, inflation-adjusted)`,
    ...(inputs.emis && inputs.emis.length > 0
      ? inputs.emis.map((e) =>
          `  EMI: ${e.label || 'Unnamed'} ₹${Number(e.amount).toLocaleString('en-IN')}/mo · Yr ${e.from_year}–${e.to_year} (fixed)`
        )
      : []),
    `  Monthly Income:        ₹${Number(inputs.monthly_income).toLocaleString('en-IN')}`,
    `  Income Growth:         ${incomeGrowthLabel}`,
    `  Investment Return:     ${data.return_rate}%`,
    `  Inflation Rate:        ${data.inflation_rate}%`,
    `  Real Return:           ${data.real_return}% (return − inflation)`,
    `  Planning Horizon:      ${inputs.income_stop_year} years`,
    inputs.current_networth
      ? `  Current Net Worth:     ₹${Number(inputs.current_networth).toLocaleString('en-IN')}`
      : null,
    '',
    '🎯 Results',
    `  Annual Expense (today):  ₹${Number(data.annual_expense_y0).toLocaleString('en-IN')}`,
    `  Annual Income (today):   ₹${Number(data.annual_income_y0).toLocaleString('en-IN')}`,
    `  Net Annual Outflow:      ₹${Number(data.net_expense_y0).toLocaleString('en-IN')}`,
    data.big_expense_pv > 0
      ? `  Big Expenses (PV):       ${formatCompact(data.big_expense_pv)}`
      : null,
    data.big_income_pv > 0
      ? `  Windfall Income (PV):    ${formatCompact(data.big_income_pv)}`
      : null,
    `  Required Corpus:         ${formatINR(data.total_corpus)}`,
    `  Safe Corpus (+20%):      ${formatINR(data.safe_corpus)}`,
    `  Status:                  ${data.viability}`,
    data.crossover_year
      ? `  Income Crossover:        Year ${data.crossover_year} (income ≥ expenses)`
      : '  Income Crossover:        Never (income never catches up)',
    '',
    '─'.repeat(44),
    'Calculated at https://proud-pond-050920900.1.azurestaticapps.net',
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
