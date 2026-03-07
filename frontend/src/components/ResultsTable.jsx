import React from 'react';
import { formatINR, formatCompact, formatPct } from '../utils/format';

const RATE_COLORS = {
  10: 'text-red-400',
  11: 'text-yellow-400',
  12: 'text-green-400',
  13: 'text-blue-400',
};

function viabilityBadge(viability) {
  if (viability === 'Income covers expenses')
    return <span className="px-2 py-0.5 rounded-full text-xs bg-green-900 text-green-300">✓ Covered</span>;
  if (viability === 'Viable')
    return <span className="px-2 py-0.5 rounded-full text-xs bg-blue-900 text-blue-300">✓ Viable</span>;
  return <span className="px-2 py-0.5 rounded-full text-xs bg-red-900 text-red-300">⚠ {viability}</span>;
}

export default function ResultsTable({ results }) {
  if (!results) return null;

  const entries = Object.entries(results).sort((a, b) => Number(a[0]) - Number(b[0]));

  return (
    <div className="card overflow-x-auto">
      <h2 className="section-title flex items-center gap-2">
        <span className="text-green-400">📊</span> Corpus Comparison Table
      </h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-700 text-slate-400 text-left">
            <th className="pb-2 pr-4">Return Rate</th>
            <th className="pb-2 pr-4">Real Return</th>
            <th className="pb-2 pr-4">Net Annual Expense</th>
            <th className="pb-2 pr-4">Base Corpus</th>
            <th className="pb-2 pr-4">Big Exp PV</th>
            <th className="pb-2 pr-4 font-bold text-slate-200">Total Corpus</th>
            <th className="pb-2 pr-4">Safe Corpus (+20%)</th>
            <th className="pb-2 pr-4">Crossover Year</th>
            <th className="pb-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([rate, data]) => (
            <tr
              key={rate}
              className="border-b border-slate-800 hover:bg-slate-800 transition-colors"
            >
              <td className={`py-2.5 pr-4 font-bold ${RATE_COLORS[Number(rate)] || 'text-purple-400'}`}>
                {rate}%
              </td>
              <td className="py-2.5 pr-4 text-slate-300">{formatPct(data.real_return)}</td>
              <td className="py-2.5 pr-4 text-slate-300">{formatCompact(data.net_expense_y0)}/yr</td>
              <td className="py-2.5 pr-4 text-slate-300">{formatCompact(data.base_corpus)}</td>
              <td className="py-2.5 pr-4 text-slate-400">{data.big_expense_pv > 0 ? formatCompact(data.big_expense_pv) : '—'}</td>
              <td className="py-2.5 pr-4 font-bold text-white text-base">{formatINR(data.total_corpus)}</td>
              <td className="py-2.5 pr-4 text-yellow-300">{formatINR(data.safe_corpus)}</td>
              <td className="py-2.5 pr-4">
                {data.crossover_year ? (
                  <span className="text-blue-300">Year {data.crossover_year}</span>
                ) : (
                  <span className="text-red-400">Never</span>
                )}
              </td>
              <td className="py-2.5">{viabilityBadge(data.viability)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
