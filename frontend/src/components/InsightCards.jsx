import React from 'react';
import { formatINR, formatCompact } from '../utils/format';

export default function InsightCards({ results, inputs }) {
  if (!results) return null;

  const entries = Object.entries(results).sort((a, b) => Number(a[0]) - Number(b[0]));
  const midEntry = entries[Math.floor(entries.length / 2)] || entries[0];
  const [midRate, midData] = midEntry || ['12', {}];

  // Sweet spot: the scenario with the best real_return > 0
  const viable = entries.filter(([, d]) => d.real_return > 0);
  const sweetSpot = viable.length > 0 ? viable[viable.length - 1] : entries[entries.length - 1];
  const [sweetRate, sweetData] = sweetSpot || [];

  // Minimum corpus across all scenarios
  const minCorpus = Math.min(...entries.map(([, d]) => d.total_corpus));
  const maxCorpus = Math.max(...entries.map(([, d]) => d.total_corpus));

  const crossoverYear = midData.crossover_year;

  // Net cashflow at year 5 & 10 from middle return scenario
  const netExp = midData.net_expense_y0 || 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Sweet spot */}
      <InsightCard
        icon="🎯"
        title="Sweet Spot Corpus"
        color="blue"
        main={formatCompact(sweetData?.total_corpus)}
        sub={`At ${sweetRate}% return (highest viable)`}
        detail={`Real return: ${sweetData?.real_return?.toFixed(1)}%`}
      />

      {/* Safety buffer */}
      <InsightCard
        icon="🛡️"
        title="Recommended Safe Corpus"
        color="yellow"
        main={formatCompact(midData?.safe_corpus)}
        sub={`20% safety buffer on ${midRate}% scenario`}
        detail={`Base + ₹${formatCompact(midData?.total_corpus ? midData.total_corpus * 0.2 : 0)} buffer`}
      />

      {/* Crossover year */}
      <InsightCard
        icon="🏁"
        title="Income Crossover Year"
        color="green"
        main={crossoverYear ? `Year ${crossoverYear}` : 'Never'}
        sub="When income ≥ inflation-adjusted expense"
        detail={
          crossoverYear
            ? `After ${crossoverYear} yrs, income self-funds lifestyle`
            : 'Income never catches up with expenses'
        }
      />

      {/* Corpus range */}
      <InsightCard
        icon="📈"
        title="Corpus Range"
        color="purple"
        main={`${formatCompact(minCorpus)} – ${formatCompact(maxCorpus)}`}
        sub={`Across ${entries.length} return scenario(s)`}
        detail={`Net annual outflow today: ${formatCompact(netExp)}`}
      />
    </div>
  );
}

function InsightCard({ icon, title, color, main, sub, detail }) {
  const colorMap = {
    blue: 'border-blue-600 bg-blue-950/40',
    yellow: 'border-yellow-500 bg-yellow-950/40',
    green: 'border-green-600 bg-green-950/40',
    purple: 'border-purple-600 bg-purple-950/40',
  };
  const textMap = {
    blue: 'text-blue-300',
    yellow: 'text-yellow-300',
    green: 'text-green-300',
    purple: 'text-purple-300',
  };

  return (
    <div className={`rounded-xl border p-4 shadow-lg ${colorMap[color] || colorMap.blue}`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">{icon}</span>
        <span className="text-xs text-slate-400 uppercase tracking-wide">{title}</span>
      </div>
      <div className={`text-2xl font-bold ${textMap[color]}`}>{main}</div>
      <div className="text-xs text-slate-400 mt-1">{sub}</div>
      <div className="text-xs text-slate-500 mt-0.5">{detail}</div>
    </div>
  );
}
