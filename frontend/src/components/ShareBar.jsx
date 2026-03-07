import React, { useState } from 'react';
import { encodeStateToURL } from '../utils/url';
import { formatINR, formatCompact } from '../utils/format';

function buildSummaryText(inputs, results) {
  if (!results) return '';
  const entries = Object.entries(results).sort((a, b) => Number(a[0]) - Number(b[0]));
  const r12 = results['12'] || entries[0]?.[1];
  const lines = [
    '📊 Financial Freedom Calculator',
    '',
    `Monthly Expense: ₹${Number(inputs.monthly_expense).toLocaleString('en-IN')}`,
    `Monthly Income:  ₹${Number(inputs.monthly_income).toLocaleString('en-IN')}`,
    `Income Growth: ${inputs.income_growth_value}${inputs.income_growth_type === 'percentage' ? '%' : ' ₹'}/yr`,
    `Inflation: ${inputs.inflation_rate}%`,
    '',
    '🎯 Required Corpus:',
    ...entries.map(
      ([k, v]) =>
        `  @${k}% return → ${formatCompact(v.total_corpus)} (safe: ${formatCompact(v.safe_corpus)})`
    ),
    '',
    r12?.crossover_year ? `🏁 Income covers expenses from Year ${r12.crossover_year}` : '',
  ].filter((l) => l !== undefined);

  return lines.join('\n');
}

export default function ShareBar({ inputs, results }) {
  const [copied, setCopied] = useState(false);
  const [waCopied, setWaCopied] = useState(false);

  const handleCopyURL = () => {
    const url = encodeStateToURL(inputs);
    window.history.replaceState({}, '', url);
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleWhatsApp = () => {
    const text = buildSummaryText(inputs, results);
    navigator.clipboard.writeText(text).then(() => {
      setWaCopied(true);
      setTimeout(() => setWaCopied(false), 2000);
    });
  };

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <button
        onClick={handleCopyURL}
        className="btn-secondary flex items-center gap-1.5 text-xs"
        title="Copy shareable URL with all your inputs"
      >
        <span>🔗</span>
        {copied ? 'URL Copied!' : 'Share URL'}
      </button>
      <button
        onClick={handleWhatsApp}
        className="flex items-center gap-1.5 bg-green-800 hover:bg-green-700 text-white font-medium px-4 py-2 rounded-lg text-xs transition-colors"
        title="Copy WhatsApp-friendly summary"
      >
        <span>📱</span>
        {waCopied ? 'Copied for WhatsApp!' : 'WhatsApp Summary'}
      </button>
    </div>
  );
}
