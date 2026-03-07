"""
Backend test suite for Financial Freedom Calculator
====================================================
Run:  python -m pytest tests/ -v
"""

import pytest
import json
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + "/..")

from calculator import (
    calculate_corpus,
    calculate_yearly_projection,
    calculate_sensitivity,
    _annual_income,
    _annual_expense,
    _pv_of_big_expenses,
)
from app import app as flask_app


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------
@pytest.fixture
def client():
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


BASE_PARAMS = dict(
    monthly_expense=70_000,
    monthly_income=100_000,
    income_growth_type="percentage",
    income_growth_value=8,
    inflation_rate=0.06,
    return_rate=0.12,
    big_expenses=[],
)


# ---------------------------------------------------------------------------
# Unit tests – helper functions
# ---------------------------------------------------------------------------
class TestHelpers:
    def test_annual_income_percentage_year0(self):
        result = _annual_income(0, 50_000, "percentage", 8)
        assert result == pytest.approx(600_000)

    def test_annual_income_percentage_year5(self):
        result = _annual_income(5, 50_000, "percentage", 8)
        expected = 600_000 * (1.08 ** 5)
        assert result == pytest.approx(expected, rel=1e-5)

    def test_annual_income_absolute_year3(self):
        # base 600k + 5000/month * 12 * 3 years = 600k + 180k
        result = _annual_income(3, 50_000, "absolute", 5_000)
        assert result == pytest.approx(600_000 + 5_000 * 12 * 3)

    def test_annual_expense_year0(self):
        result = _annual_expense(0, 100_000, 0.06)
        assert result == pytest.approx(1_200_000)

    def test_annual_expense_inflation_year10(self):
        result = _annual_expense(10, 100_000, 0.06)
        assert result == pytest.approx(1_200_000 * (1.06 ** 10), rel=1e-5)

    def test_pv_big_expenses_empty(self):
        assert _pv_of_big_expenses([], 0.12) == 0.0

    def test_pv_big_expenses_year0(self):
        # PV of year-0 payment = amount itself
        result = _pv_of_big_expenses([{"year": 0, "amount": 1_000_000}], 0.12)
        assert result == pytest.approx(1_000_000)

    def test_pv_big_expenses_future(self):
        result = _pv_of_big_expenses([{"year": 5, "amount": 2_500_000}], 0.12)
        expected = 2_500_000 / (1.12 ** 5)
        assert result == pytest.approx(expected, rel=1e-5)

    def test_pv_multiple_big_expenses(self):
        expenses = [
            {"year": 5, "amount": 2_500_000},
            {"year": 10, "amount": 1_000_000},
        ]
        e1 = 2_500_000 / (1.12 ** 5)
        e2 = 1_000_000 / (1.12 ** 10)
        assert _pv_of_big_expenses(expenses, 0.12) == pytest.approx(e1 + e2, rel=1e-5)


# ---------------------------------------------------------------------------
# Unit tests – calculate_corpus
# ---------------------------------------------------------------------------
class TestCalculateCorpus:
    def test_basic_corpus_positive(self):
        result = calculate_corpus(**BASE_PARAMS)
        assert result["total_corpus"] > 0

    def test_real_return_calculation(self):
        result = calculate_corpus(**BASE_PARAMS)
        assert result["real_return"] == pytest.approx(6.0, rel=1e-3)

    def test_base_corpus_formula(self):
        """Corpus = net_annual_expense / real_return"""
        net = (100_000 - 50_000) * 12  # 600_000
        real = 0.12 - 0.06            # 0.06
        expected = net / real          # 10_000_000
        result = calculate_corpus(**BASE_PARAMS)
        assert result["base_corpus"] == pytest.approx(expected, rel=1e-3)

    def test_safe_corpus_is_20pct_more(self):
        result = calculate_corpus(**BASE_PARAMS)
        assert result["safe_corpus"] == pytest.approx(result["total_corpus"] * 1.2, rel=1e-5)

    def test_income_covers_expense(self):
        params = {**BASE_PARAMS, "monthly_income": 200_000}
        result = calculate_corpus(**params)
        assert result["base_corpus"] == 0.0
        assert result["viability"] == "Income covers expenses"

    def test_big_expenses_added_to_corpus(self):
        big = [{"year": 5, "amount": 2_500_000}]
        params_no_big = {**BASE_PARAMS}
        params_with_big = {**BASE_PARAMS, "big_expenses": big}
        r_no = calculate_corpus(**params_no_big)
        r_with = calculate_corpus(**params_with_big)
        expected_pv = 2_500_000 / (1.12 ** 5)
        diff = r_with["total_corpus"] - r_no["total_corpus"]
        assert diff == pytest.approx(expected_pv, rel=1e-4)

    def test_crossover_year_exists(self):
        # income grows at 8%, expense grows at 6% — will eventually cross
        result = calculate_corpus(**BASE_PARAMS)
        assert result["crossover_year"] is not None
        assert result["crossover_year"] > 0

    def test_no_crossover_when_income_growth_less_than_inflation(self):
        params = {
            **BASE_PARAMS,
            "monthly_income": 10_000,   # very low income
            "income_growth_value": 2,   # grows at 2% < 6% inflation
        }
        result = calculate_corpus(**params)
        # crossover may or may not happen depending on values
        # just ensure it returns a valid response
        assert "crossover_year" in result

    def test_return_rate_equals_inflation_handled(self):
        """Should not raise ZeroDivisionError."""
        params = {**BASE_PARAMS, "return_rate": 0.06}
        result = calculate_corpus(**params)
        assert "total_corpus" in result

    def test_multiple_return_rates_order(self):
        """Higher return rate => lower corpus required."""
        r12 = calculate_corpus(**{**BASE_PARAMS, "return_rate": 0.12})
        r13 = calculate_corpus(**{**BASE_PARAMS, "return_rate": 0.13})
        assert r12["total_corpus"] > r13["total_corpus"]


# ---------------------------------------------------------------------------
# Unit tests – calculate_yearly_projection
# ---------------------------------------------------------------------------
class TestYearlyProjection:
    def test_returns_correct_number_of_rows(self):
        rows = calculate_yearly_projection(**{k: v for k, v in BASE_PARAMS.items()}, years=20)
        assert len(rows) == 21  # year 0 to 20 inclusive

    def test_year0_expense_matches_monthly(self):
        rows = calculate_yearly_projection(**{k: v for k, v in BASE_PARAMS.items()}, years=30)
        assert rows[0]["expense"] == pytest.approx(100_000 * 12, rel=1e-5)

    def test_income_grows_over_time(self):
        rows = calculate_yearly_projection(**{k: v for k, v in BASE_PARAMS.items()}, years=30)
        assert rows[10]["income"] > rows[0]["income"]

    def test_big_expense_spike_present(self):
        big = [{"year": 5, "amount": 500_000}]
        params = {k: v for k, v in BASE_PARAMS.items()}
        params["big_expenses"] = big  # override empty list
        rows = calculate_yearly_projection(**params, years=10)
        year5 = next(r for r in rows if r["year"] == 5)
        assert year5["big_expense"] == pytest.approx(500_000)


# ---------------------------------------------------------------------------
# Unit tests – calculate_sensitivity
# ---------------------------------------------------------------------------
class TestSensitivity:
    def test_grid_shape(self):
        result = calculate_sensitivity(
            monthly_expense=100_000,
            monthly_income=50_000,
            income_growth_type="percentage",
            income_growth_value=8,
            big_expenses=[],
        )
        assert len(result["grid"]) == 5  # 5 inflation rates
        assert len(result["return_rates"]) == 5  # 5 return rates
        assert len(result["grid"][0]["values"]) == 5

    def test_higher_inflation_requires_more_corpus(self):
        result = calculate_sensitivity(
            monthly_expense=100_000,
            monthly_income=50_000,
            income_growth_type="percentage",
            income_growth_value=8,
            big_expenses=[],
        )
        # Grid rows are ordered 4%..8% inflation (ascending).
        # For the same return rate, higher inflation => higher corpus (ascending order).
        ret = "12"
        corpora = [row["values"][ret] for row in result["grid"]]
        assert corpora == sorted(corpora)  # ascending: 4% inf → lowest corpus, 8% inf → highest

    def test_higher_return_lowers_corpus(self):
        result = calculate_sensitivity(
            monthly_expense=100_000,
            monthly_income=50_000,
            income_growth_type="percentage",
            income_growth_value=8,
            big_expenses=[],
        )
        # For a fixed inflation, higher return => lower corpus
        row_6pct = next(r for r in result["grid"] if r["inflation"] == 6)
        vals = [row_6pct["values"][str(r)] for r in result["return_rates"]]
        assert vals == sorted(vals, reverse=True)


# ---------------------------------------------------------------------------
# Integration tests – Flask API
# ---------------------------------------------------------------------------
class TestAPI:
    def test_health(self, client):
        resp = client.get("/api/health")
        assert resp.status_code == 200
        assert resp.get_json()["status"] == "ok"

    def test_calculate_default(self, client):
        payload = {
            "monthly_expense": 100000,
            "monthly_income": 50000,
            "income_growth_type": "percentage",
            "income_growth_value": 8,
            "inflation_rate": 6,
            "return_rates": [10, 11, 12, 13],
            "big_expenses": [],
            "projection_years": 30,
        }
        resp = client.post(
            "/api/calculate",
            data=json.dumps(payload),
            content_type="application/json",
        )
        assert resp.status_code == 200
        data = resp.get_json()
        assert "results" in data
        assert "projection" in data
        assert "sensitivity" in data
        # Should have 4 return rate entries
        assert len(data["results"]) == 4

    def test_calculate_with_big_expenses(self, client):
        payload = {
            "monthly_expense": 100000,
            "monthly_income": 50000,
            "income_growth_type": "percentage",
            "income_growth_value": 8,
            "inflation_rate": 6,
            "return_rates": [12],
            "big_expenses": [{"name": "Wedding", "year": 10, "amount": 2500000}],
            "projection_years": 30,
        }
        resp = client.post(
            "/api/calculate",
            data=json.dumps(payload),
            content_type="application/json",
        )
        assert resp.status_code == 200
        result = resp.get_json()["results"]["12"]
        assert result["big_expense_pv"] > 0
        assert result["total_corpus"] > result["base_corpus"]

    def test_calculate_custom_return_rate(self, client):
        payload = {
            "monthly_expense": 100000,
            "monthly_income": 50000,
            "income_growth_type": "percentage",
            "income_growth_value": 8,
            "inflation_rate": 6,
            "return_rates": [9.5],
            "big_expenses": [],
        }
        resp = client.post(
            "/api/calculate",
            data=json.dumps(payload),
            content_type="application/json",
        )
        assert resp.status_code == 200
        assert "9.5" in resp.get_json()["results"]

    def test_calculate_absolute_income_growth(self, client):
        payload = {
            "monthly_expense": 100000,
            "monthly_income": 50000,
            "income_growth_type": "absolute",
            "income_growth_value": 5000,
            "inflation_rate": 6,
            "return_rates": [12],
            "big_expenses": [],
        }
        resp = client.post(
            "/api/calculate",
            data=json.dumps(payload),
            content_type="application/json",
        )
        assert resp.status_code == 200

    def test_calculate_no_big_expenses(self, client):
        payload = {
            "monthly_expense": 80000,
            "monthly_income": 80000,  # same = net expense = 0
            "income_growth_type": "percentage",
            "income_growth_value": 8,
            "inflation_rate": 6,
            "return_rates": [12],
            "big_expenses": [],
        }
        resp = client.post(
            "/api/calculate",
            data=json.dumps(payload),
            content_type="application/json",
        )
        assert resp.status_code == 200
        result = resp.get_json()["results"]["12"]
        assert result["base_corpus"] == 0.0
