"""
Core Financial Freedom Calculator Engine
=========================================
Formula:  Corpus = Annual_Net_Expense / (Return_Rate - Inflation_Rate)
where Net_Expense = Total_Expenses - Income  (in year-0 terms)

Big-ticket expenses are discounted back to present value:
  PV = FV / (1 + return_rate) ^ year
"""

from typing import List, Dict, Any


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _annual_income(year: int, monthly_income: float, income_growth_type: str, income_growth_value: float) -> float:
    """Returns annual income in the given year (year=0 means current year)."""
    base = monthly_income * 12
    if income_growth_type == "percentage":
        rate = income_growth_value / 100
        return base * ((1 + rate) ** year)
    else:  # absolute rupee increment per year
        return base + income_growth_value * 12 * year


def _annual_expense(year: int, monthly_expense: float, inflation_rate: float) -> float:
    """Returns inflation-adjusted annual expense in the given year."""
    return (monthly_expense * 12) * ((1 + inflation_rate) ** year)


def _pv_of_big_expenses(big_expenses: List[Dict], return_rate: float) -> float:
    """Sum of present values of all big-ticket one-time expenses."""
    total = 0.0
    for exp in big_expenses:
        year = int(exp.get("year", 1))
        amount = float(exp.get("amount", 0))
        if year <= 0:
            total += amount
        else:
            total += amount / ((1 + return_rate) ** year)
    return total


def _pv_of_big_incomes(big_incomes: List[Dict], return_rate: float) -> float:
    """Sum of present values of all big one-time income events."""
    total = 0.0
    for inc in big_incomes:
        year = int(inc.get("year", 1))
        amount = float(inc.get("amount", 0))
        if year <= 0:
            total += amount
        else:
            total += amount / ((1 + return_rate) ** year)
    return total


# ---------------------------------------------------------------------------

def calculate_corpus(
    monthly_expense: float,
    monthly_income: float,
    income_growth_type: str,
    income_growth_value: float,
    inflation_rate: float,
    return_rate: float,
    big_expenses: List[Dict],
    horizon_years: int = 30,
    big_incomes: List[Dict] = None,
) -> Dict[str, Any]:
    """
    Returns corpus info dict for a single return_rate scenario.

    Uses a finite-horizon DCF model:
        Corpus = Σ (expense_y - income_y) / (1+r)^y   for y = 1..horizon_years

    Income growth is properly accounted for each year, so a higher
    income_growth_value correctly reduces the required corpus.
    Big-ticket expenses are also discounted to present value and added.
    """
    real_return = return_rate - inflation_rate
    annual_expense_y0 = monthly_expense * 12
    annual_income_y0  = monthly_income * 12
    net_expense_y0    = annual_expense_y0 - annual_income_y0

    if big_incomes is None:
        big_incomes = []

    # Sum PV of (expense - income) over the horizon — this is the raw corpus
    # needed so that net worth reaches exactly ₹0 at horizon_years.
    raw_corpus = 0.0
    crossover_year = None

    for y in range(1, horizon_years + 1):
        inc = _annual_income(y, monthly_income, income_growth_type, income_growth_value)
        exp = _annual_expense(y, monthly_expense, inflation_rate)
        raw_corpus += (exp - inc) / ((1 + return_rate) ** y)
        if crossover_year is None and inc >= exp:
            crossover_year = y

    base_corpus = max(raw_corpus, 0.0)  # corpus can't be negative

    viability = (
        "Income covers expenses from start"
        if net_expense_y0 <= 0
        else ("Viable" if real_return > 0 else "Not viable (return < inflation)")
    )

    # Add PV of big-ticket expenses, subtract PV of big income events
    big_expense_pv   = _pv_of_big_expenses(big_expenses, return_rate)
    big_income_pv    = _pv_of_big_incomes(big_incomes, return_rate)
    total_corpus     = base_corpus + big_expense_pv - big_income_pv

    # Safety buffer (+20%)
    safe_corpus = total_corpus * 1.20

    if abs(real_return) < 1e-6:
        real_return = 1e-6

    return {
        "return_rate":      round(return_rate * 100, 2),
        "inflation_rate":   round(inflation_rate * 100, 2),
        "real_return":      round(real_return * 100, 2),
        "annual_expense_y0": round(annual_expense_y0, 2),
        "annual_income_y0":  round(annual_income_y0, 2),
        "net_expense_y0":    round(net_expense_y0, 2),
        "base_corpus":       round(base_corpus, 2),
        "big_expense_pv":    round(big_expense_pv, 2),
        "big_income_pv":     round(big_income_pv, 2),
        "total_corpus":      round(total_corpus, 2),
        "safe_corpus":       round(safe_corpus, 2),
        "viability":         viability,
        "crossover_year":    crossover_year,
    }


# ---------------------------------------------------------------------------
# Year-by-year projection (for charts)
# ---------------------------------------------------------------------------

def calculate_yearly_projection(
    monthly_expense: float,
    monthly_income: float,
    income_growth_type: str,
    income_growth_value: float,
    inflation_rate: float,
    return_rate: float,
    big_expenses: List[Dict],
    years: int = 30,
    big_incomes: List[Dict] = None,
) -> List[Dict]:
    """
    Returns a list of dicts: one entry per year (0..years-1).
    Each entry has: year, expense, income, big_expense, big_income, net_cashflow, corpus
    """
    if big_incomes is None:
        big_incomes = []

    big_exp_map: Dict[int, float] = {}
    for exp in big_expenses:
        yr = int(exp.get("year", 1))
        amt = float(exp.get("amount", 0))
        big_exp_map[yr] = big_exp_map.get(yr, 0) + amt

    big_inc_map: Dict[int, float] = {}
    for inc in big_incomes:
        yr = int(inc.get("year", 1))
        amt = float(inc.get("amount", 0))
        big_inc_map[yr] = big_inc_map.get(yr, 0) + amt

    # Starting corpus — use proper DCF so income growth is reflected
    corpus_info = calculate_corpus(
        monthly_expense=monthly_expense,
        monthly_income=monthly_income,
        income_growth_type=income_growth_type,
        income_growth_value=income_growth_value,
        inflation_rate=inflation_rate,
        return_rate=return_rate,
        big_expenses=big_expenses,
        horizon_years=years,
        big_incomes=big_incomes,
    )
    corpus = corpus_info["total_corpus"]

    rows = []
    for y in range(years + 1):
        exp = _annual_expense(y, monthly_expense, inflation_rate)
        inc = _annual_income(y, monthly_income, income_growth_type, income_growth_value)
        big = big_exp_map.get(y, 0)
        big_inc = big_inc_map.get(y, 0)
        net = exp - inc + big - big_inc
        # Corpus at end of year: compounds then subtracts net outflows
        corpus_return = corpus * return_rate
        corpus = corpus + corpus_return - net
        rows.append(
            {
                "year": y,
                "expense": round(exp, 2),
                "income": round(inc + big_inc, 2),
                "big_expense": round(big, 2),
                "big_income": round(big_inc, 2),
                "net_cashflow": round(inc + big_inc - exp - big, 2),
                "corpus": round(max(corpus, 0), 2),
            }
        )
    return rows


# ---------------------------------------------------------------------------
# Sensitivity grid
# ---------------------------------------------------------------------------

def calculate_sensitivity(
    monthly_expense: float,
    monthly_income: float,
    income_growth_type: str,
    income_growth_value: float,
    big_expenses: List[Dict],
    horizon_years: int = 30,
    big_incomes: List[Dict] = None,
) -> Dict:
    """
    Returns a 2-D sensitivity grid: rows = inflation rates, cols = return rates.
    Each cell = required corpus (total, no safety buffer).
    """
    if big_incomes is None:
        big_incomes = []

    inflation_rates = [4, 5, 6, 7, 8]
    return_rates_pct = [10, 11, 12, 13, 14]

    grid = []
    for inf in inflation_rates:
        row = {"inflation": inf, "values": {}}
        for ret in return_rates_pct:
            data = calculate_corpus(
                monthly_expense=monthly_expense,
                monthly_income=monthly_income,
                income_growth_type=income_growth_type,
                income_growth_value=income_growth_value,
                inflation_rate=inf / 100,
                return_rate=ret / 100,
                big_expenses=big_expenses,
                horizon_years=horizon_years,
                big_incomes=big_incomes,
            )
            row["values"][str(ret)] = data["total_corpus"]
        grid.append(row)

    return {
        "inflation_rates": inflation_rates,
        "return_rates": return_rates_pct,
        "grid": grid,
    }
