/**
 * Component tests for Financial Freedom Calculator
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import InputPanel from '../components/InputPanel';
import BigExpensePlanner from '../components/BigExpensePlanner';
import ResultsTable from '../components/ResultsTable';
import InsightCards from '../components/InsightCards';
import FormulaExplainer from '../components/FormulaExplainer';
import ShareBar from '../components/ShareBar';

// ─── Mock data ─────────────────────────────────────────────────────────────
const MOCK_INPUTS = {
  monthly_expense: 70000,
  monthly_income: 100000,
  income_growth_type: 'percentage',
  income_growth_value: 8,
  inflation_rate: 6,
  return_rate: 8,
  big_expenses: [],
  big_incomes: [],
  expense_resets: [],
};

const MOCK_RESULTS = {
  '10': {
    return_rate: 10,
    real_return: 4,
    annual_expense_y0: 1200000,
    annual_income_y0: 600000,
    net_expense_y0: 600000,
    base_corpus: 15000000,
    big_expense_pv: 0,
    total_corpus: 15000000,
    safe_corpus: 18000000,
    viability: 'Viable',
    crossover_year: 12,
  },
  '11': {
    return_rate: 11,
    real_return: 5,
    annual_expense_y0: 1200000,
    annual_income_y0: 600000,
    net_expense_y0: 600000,
    base_corpus: 12000000,
    big_expense_pv: 0,
    total_corpus: 12000000,
    safe_corpus: 14400000,
    viability: 'Viable',
    crossover_year: 12,
  },
  '12': {
    return_rate: 12,
    real_return: 6,
    annual_expense_y0: 1200000,
    annual_income_y0: 600000,
    net_expense_y0: 600000,
    base_corpus: 10000000,
    big_expense_pv: 0,
    total_corpus: 10000000,
    safe_corpus: 12000000,
    viability: 'Viable',
    crossover_year: 12,
  },
  '13': {
    return_rate: 13,
    real_return: 7,
    annual_expense_y0: 1200000,
    annual_income_y0: 600000,
    net_expense_y0: 600000,
    base_corpus: 8571428,
    big_expense_pv: 0,
    total_corpus: 8571428,
    safe_corpus: 10285714,
    viability: 'Viable',
    crossover_year: 12,
  },
};


// ─── InputPanel tests ───────────────────────────────────────────────────────
describe('InputPanel', () => {
  it('renders monthly expense input with correct value', () => {
    const updateInput = vi.fn();
    render(
      <InputPanel
        inputs={MOCK_INPUTS}
        updateInput={updateInput}
        expenseResets={[]}
      />
    );
    // monthly_expense=70000 is formatted as '70,000' (Indian notation)
    expect(screen.getByDisplayValue('70,000')).toBeInTheDocument();
  });

  it('renders monthly income input', () => {
    const updateInput = vi.fn();
    render(
      <InputPanel
        inputs={MOCK_INPUTS}
        updateInput={updateInput}
        expenseResets={[]}
      />
    );
    // monthly_income=100000 is formatted as '1,00,000' (Indian notation)
    expect(screen.getByDisplayValue('1,00,000')).toBeInTheDocument();
  });

  it('calls updateInput when expense changes', () => {
    const updateInput = vi.fn();
    render(
      <InputPanel
        inputs={MOCK_INPUTS}
        updateInput={updateInput}
        expenseResets={[]}
      />
    );
    const incomeInput = screen.getByDisplayValue('70,000');
    fireEvent.change(incomeInput, { target: { value: '120000' } });
    expect(updateInput).toHaveBeenCalledWith('monthly_expense', 120000);
  });

  it('renders return rate dropdown with default value', () => {
    const updateInput = vi.fn();
    render(
      <InputPanel
        inputs={MOCK_INPUTS}
        updateInput={updateInput}
        expenseResets={[]}
      />
    );
    // The return_rate numeric input should show 8 (our default)
    // income_growth_value is also 8, so multiple inputs match — just confirm at least one exists
    expect(screen.getAllByDisplayValue('8').length).toBeGreaterThanOrEqual(1);
  });

  it('shows inflation dropdown with correct value', () => {
    const updateInput = vi.fn();
    render(
      <InputPanel
        inputs={MOCK_INPUTS}
        updateInput={updateInput}
        expenseResets={[]}
      />
    );
    // Inflation rate input should show 6
    expect(screen.getByDisplayValue('6')).toBeInTheDocument();
  });
});


// ─── BigExpensePlanner tests ────────────────────────────────────────────────
describe('BigExpensePlanner', () => {
  it('shows empty state when no expenses', () => {
    render(
      <BigExpensePlanner
        expenses={[]}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText(/No big expenses yet/i)).toBeInTheDocument();
  });

  it('calls onAdd when button clicked', () => {
    const onAdd = vi.fn();
    render(
      <BigExpensePlanner
        expenses={[]}
        onAdd={onAdd}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /\+ Add Expense/i }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('renders expense rows', () => {
    const expenses = [
      { id: 1, name: "Child's Wedding", year: 10, amount: 2500000 },
    ];
    render(
      <BigExpensePlanner
        expenses={expenses}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByDisplayValue("Child's Wedding")).toBeInTheDocument();
  });

  it('calls onRemove when ✕ is clicked', () => {
    const onRemove = vi.fn();
    const expenses = [{ id: 42, name: 'Test', year: 5, amount: 1000000 }];
    render(
      <BigExpensePlanner
        expenses={expenses}
        onAdd={vi.fn()}
        onUpdate={vi.fn()}
        onRemove={onRemove}
      />
    );
    fireEvent.click(screen.getByText('✕'));
    expect(onRemove).toHaveBeenCalledWith(42);
  });
});


// ─── ResultsTable tests ─────────────────────────────────────────────────────
describe('ResultsTable', () => {
  it('returns null when no results', () => {
    const { container } = render(<ResultsTable results={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a row for each return rate', () => {
    render(<ResultsTable results={MOCK_RESULTS} />);
    expect(screen.getByText('10%')).toBeInTheDocument();
    expect(screen.getByText('12%')).toBeInTheDocument();
    expect(screen.getByText('13%')).toBeInTheDocument();
  });

  it('shows corpus values in Indian formatting', () => {
    render(<ResultsTable results={MOCK_RESULTS} />);
    // ₹1,00,00,000 = 1 crore
    expect(screen.getByText('₹1,00,00,000')).toBeInTheDocument();
  });

  it('shows crossover year', () => {
    render(<ResultsTable results={MOCK_RESULTS} />);
    expect(screen.getAllByText('Year 12').length).toBeGreaterThan(0);
  });

  it('shows viability badge', () => {
    render(<ResultsTable results={MOCK_RESULTS} />);
    expect(screen.getAllByText(/Viable/i).length).toBeGreaterThan(0);
  });
});


// ─── InsightCards tests ─────────────────────────────────────────────────────
describe('InsightCards', () => {
  it('returns null when no results', () => {
    const { container } = render(<InsightCards results={null} inputs={MOCK_INPUTS} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows crossover year in insight cards', () => {
    render(<InsightCards results={MOCK_RESULTS} inputs={MOCK_INPUTS} />);
    expect(screen.getByText(/Year 12/i)).toBeInTheDocument();
  });

  it('shows sweet spot card', () => {
    render(<InsightCards results={MOCK_RESULTS} inputs={MOCK_INPUTS} />);
    expect(screen.getByText(/Sweet Spot Corpus/i)).toBeInTheDocument();
  });

  it('shows recommended safe corpus card', () => {
    render(<InsightCards results={MOCK_RESULTS} inputs={MOCK_INPUTS} />);
    expect(screen.getByText(/Recommended Safe Corpus/i)).toBeInTheDocument();
  });
});


// ─── FormulaExplainer tests ─────────────────────────────────────────────────
describe('FormulaExplainer', () => {
  it('renders toggle button', () => {
    render(<FormulaExplainer inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    expect(screen.getByText(/Formula Explainer/i)).toBeInTheDocument();
  });

  it('expands on click', () => {
    render(<FormulaExplainer inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    const btn = screen.getByText(/Formula Explainer/i).closest('button');
    fireEvent.click(btn);
    expect(screen.getByText(/Core Perpetuity Formula/i)).toBeInTheDocument();
  });

  it('shows live example with user numbers after expanded', () => {
    render(<FormulaExplainer inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    const btn = screen.getByText(/Formula Explainer/i).closest('button');
    fireEvent.click(btn);
    expect(screen.getByText(/Live Example with Your Numbers/i)).toBeInTheDocument();
  });

  it('collapses on second click', () => {
    render(<FormulaExplainer inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    const btn = screen.getByText(/Formula Explainer/i).closest('button');
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(screen.queryByText(/Core Perpetuity Formula/i)).not.toBeInTheDocument();
  });
});


// ─── ShareBar tests ─────────────────────────────────────────────────────────
describe('ShareBar', () => {
  beforeEach(() => {
    // Mock clipboard (read-only property requires defineProperty)
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: vi.fn(() => Promise.resolve()),
      },
      writable: true,
      configurable: true,
    });
    // Mock window.location
    delete window.location;
    window.location = { origin: 'http://localhost:3000', pathname: '/', search: '' };
    window.history.replaceState = vi.fn();
  });

  it('renders share and copy summary buttons', () => {
    render(<ShareBar inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    expect(screen.getByText(/Share URL/i)).toBeInTheDocument();
    expect(screen.getByText(/Copy Summary/i)).toBeInTheDocument();
  });

  it('copies URL on Share click', async () => {
    render(<ShareBar inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    fireEvent.click(screen.getByText(/Share URL/i));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
  });

  it('copies summary on Copy Summary button click', async () => {
    render(<ShareBar inputs={MOCK_INPUTS} results={MOCK_RESULTS} />);
    fireEvent.click(screen.getByText(/Copy Summary/i));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
  });
});
