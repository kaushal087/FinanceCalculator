from flask import Flask, request, jsonify
from flask_cors import CORS
from calculator import (
    calculate_corpus,
    calculate_yearly_projection,
    calculate_sensitivity,
)

app = Flask(__name__)
CORS(app)


@app.route("/api/calculate", methods=["POST"])
def calculate():
    data = request.get_json()

    monthly_expense = float(data.get("monthly_expense", 100000))
    monthly_income = float(data.get("monthly_income", 50000))
    income_growth_type = data.get("income_growth_type", "percentage")
    income_growth_value = float(data.get("income_growth_value", 8))
    inflation_rate = float(data.get("inflation_rate", 6)) / 100
    return_rates = data.get("return_rates", [8])
    big_expenses = data.get("big_expenses", [])
    big_incomes = data.get("big_incomes", [])
    projection_years = int(data.get("projection_years", 30))
    income_stop_year = int(data.get("income_stop_year", projection_years))

    results = {}
    for rate in return_rates:
        r = float(rate) / 100
        corpus_info = calculate_corpus(
            monthly_expense=monthly_expense,
            monthly_income=monthly_income,
            income_growth_type=income_growth_type,
            income_growth_value=income_growth_value,
            inflation_rate=inflation_rate,
            return_rate=r,
            big_expenses=big_expenses,
            horizon_years=income_stop_year,
            big_incomes=big_incomes,
        )
        results[str(rate)] = corpus_info

    projection = calculate_yearly_projection(
        monthly_expense=monthly_expense,
        monthly_income=monthly_income,
        income_growth_type=income_growth_type,
        income_growth_value=income_growth_value,
        inflation_rate=inflation_rate,
        return_rate=float(return_rates[0]) / 100,
        big_expenses=big_expenses,
        years=income_stop_year,
        big_incomes=big_incomes,
    )

    sensitivity = calculate_sensitivity(
        monthly_expense=monthly_expense,
        monthly_income=monthly_income,
        income_growth_type=income_growth_type,
        income_growth_value=income_growth_value,
        big_expenses=big_expenses,
        horizon_years=income_stop_year,
        big_incomes=big_incomes,
    )

    return jsonify(
        {
            "results": results,
            "projection": projection,
            "sensitivity": sensitivity,
        }
    )


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(debug=True, port=5001)
