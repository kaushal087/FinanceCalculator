/**
 * Shareable URL utilities — encode/decode all calculator state as query params
 */

const QP_MAP = {
  me: 'monthly_expense',
  mi: 'monthly_income',
  igt: 'income_growth_type',
  igv: 'income_growth_value',
  inf: 'inflation_rate',
  rr: 'return_rate',
  be: 'big_expenses',
  bi: 'big_incomes',
};

export function encodeStateToURL(state) {
  const params = new URLSearchParams();
  params.set('me', state.monthly_expense);
  if (state.emis && state.emis.length > 0) params.set('emis', JSON.stringify(state.emis));
  params.set('mi', state.monthly_income);
  params.set('igt', state.income_growth_type);
  params.set('igv', state.income_growth_value);
  params.set('inf', state.inflation_rate);
  params.set('rr', state.return_rate);
  params.set('cnw', state.current_networth ?? 0);
  if (state.big_expenses && state.big_expenses.length > 0) {
    params.set('be', JSON.stringify(state.big_expenses));
  }
  if (state.big_incomes && state.big_incomes.length > 0) {
    params.set('bi', JSON.stringify(state.big_incomes));
  }
  if (state.expense_resets && state.expense_resets.length > 0) {
    params.set('er', JSON.stringify(state.expense_resets));
  }
  if (state.income_resets && state.income_resets.length > 0) {
    params.set('ir', JSON.stringify(state.income_resets));
  }
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

export function decodeURLToState(defaults) {
  const params = new URLSearchParams(window.location.search);
  const state = { ...defaults };
  if (params.get('me')) state.monthly_expense = Number(params.get('me'));
  if (params.get('emis')) {
    try { state.emis = JSON.parse(params.get('emis')); } catch {}
  }
  if (params.get('mi')) state.monthly_income = Number(params.get('mi'));
  if (params.get('igt')) state.income_growth_type = params.get('igt');
  if (params.get('igv')) state.income_growth_value = Number(params.get('igv'));
  if (params.get('inf')) state.inflation_rate = Number(params.get('inf'));
  if (params.get('rr')) state.return_rate = Number(params.get('rr'));
  if (params.get('cnw')) state.current_networth = Number(params.get('cnw'));
  if (params.get('be')) {
    try { state.big_expenses = JSON.parse(params.get('be')); } catch {}
  }
  if (params.get('bi')) {
    try { state.big_incomes = JSON.parse(params.get('bi')); } catch {}
  }
  if (params.get('er')) {
    try { state.expense_resets = JSON.parse(params.get('er')); } catch {}
  }
  if (params.get('ir')) {
    try { state.income_resets = JSON.parse(params.get('ir')); } catch {}
  }
  return state;
}

export function buildWhatsAppSummary(inputs, results) {
  if (!results) return '';
  const rateKey = String(inputs.return_rate ?? 8);
  const r12 = results[rateKey] || Object.values(results)[0];
  if (!r12) return '';
  const { formatINR, formatPct } = require('./format');
  const lines = [
    '📊 *Financial Freedom Calculator*',
    '',
    `Monthly Expense: ₹${Number(inputs.monthly_expense).toLocaleString('en-IN')}`,
    `Monthly Income:  ₹${Number(inputs.monthly_income).toLocaleString('en-IN')}`,
    `Inflation: ${inputs.inflation_rate}% | Income Growth: ${inputs.income_growth_value}%`,
    '',
    '🎯 *Required Corpus (@12% return)*',
    `Total Corpus: ₹${Number(r12.total_corpus).toLocaleString('en-IN')}`,
    `Safe Corpus (+20%): ₹${Number(r12.safe_corpus).toLocaleString('en-IN')}`,
    `Crossover Year: ${r12.crossover_year || 'N/A'}`,
    '',
    '📈 All scenarios:',
    ...Object.entries(results).map(
      ([k, v]) => `  ${k}% return → ₹${Number(v.total_corpus).toLocaleString('en-IN')}`
    ),
  ];
  return lines.join('\n');
}
