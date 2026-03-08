# 💰 Finance Calculator — Financial Freedom Planner

A fully client-side financial freedom calculator built with React + Vite. Enter your income, expenses, EMIs, investments and life events to discover **when you can retire** — the exact year your investment corpus generates enough passive returns to fund your lifestyle forever, without a salary.

**Live:** [https://proud-pond-050920900.1.azurestaticapps.net](https://proud-pond-050920900.1.azurestaticapps.net)

---

## Table of Contents

1. [What is Financial Freedom?](#what-is-financial-freedom)
2. [Features](#features)
3. [How the Calculator Works](#how-the-calculator-works)
   - [Core Inputs](#core-inputs)
   - [Lifestyle Expenses with Inflation](#lifestyle-expenses-with-inflation)
   - [EMI Planner](#emi-planner)
   - [Income Change Events](#income-change-events)
   - [Lifestyle Change Events](#lifestyle-change-events)
   - [Big Expense Planner](#big-expense-planner)
   - [Big Income Planner](#big-income-planner)
4. [Charts Explained](#charts-explained)
   - [Chart 1 — Net Worth vs Expenses](#chart-1--net-worth-vs-expenses)
   - [Chart 2 — 9 Scenarios](#chart-2--9-scenarios)
   - [Chart 3 — Expense-Only Corpus](#chart-3--expense-only-corpus)
5. [Tech Stack](#tech-stack)
6. [Project Structure](#project-structure)
7. [Local Development](#local-development)
8. [Testing](#testing)
9. [Build](#build)
10. [Deployment](#deployment)
    - [Branch Strategy](#branch-strategy)
    - [GitHub Actions CI/CD](#github-actions-cicd)
    - [Required Secrets](#required-secrets)
    - [Manual Deploy](#manual-deploy)
11. [Privacy](#privacy)

---

## What is Financial Freedom?

Financial freedom (a.k.a. FIRE — Financial Independence, Retire Early) means your invested wealth generates enough annual returns to cover all your living expenses, **indefinitely**, without needing a salary.

The key number is your **Required Corpus**: the lump sum that, invested at a real return rate above inflation, produces passive income equal to your annual expenses.

```
Required Corpus = Σ [Annual Expense at Year y] / (1 + returnRate)^y
                  for y = 1..projectionYears
```

---

## Features

| Feature | Details |
|---|---|
| **Freedom Year** | Predicts the exact year your net worth covers all future expenses |
| **Inflation-aware expenses** | Lifestyle costs compound annually at your chosen rate |
| **Time-bound EMIs** | Fixed loan repayments (no inflation) active only during their year range |
| **Income growth** | % per year (compound) or ₹ per year (linear) |
| **Income change events** | Hard resets to income at any future year (job change, loss, promotion) |
| **Lifestyle change events** | Hard resets to expense at any future year (move cities, kids grow up, marriage) |
| **Big Expenses** | One-off future costs deducted from corpus in the year they occur |
| **Big Incomes** | One-off future windfalls added to corpus in the year they occur |
| **3 Projection Charts** | See your financial future from 3 different analytical angles |
| **9-scenario stress test** | Simultaneously plots 3 return rates × 3 inflation rates |
| **Shareable URLs** | Full state encoded in URL for easy sharing |
| **localStorage persistence** | State saved locally; survives page refresh |
| **Fully offline** | Zero backend — all calculations run in the browser |

---

## How the Calculator Works

### Core Inputs

| Input | Description |
|---|---|
| **Current Net Worth** | Total assets (savings + investments + property) minus liabilities (loans + credit cards). Can be negative. |
| **Monthly Income** | All regular take-home: salary, rental income, freelance, pension. Excludes one-off windfalls. |
| **Monthly Expense** | Regular living costs: rent, groceries, fuel, subscriptions, school fees. EMIs are separate. |
| **Investment Return Rate** | Expected annual portfolio return. Indian equity mutual funds have historically yielded 11–13%. |
| **Inflation Rate** | Annual rise in cost of living. India's long-term average is 5–6%. |
| **Years to Live From Now** | How many years should your money last. The corpus is sized to reach exactly ₹0 at this horizon. |

### Lifestyle Expenses with Inflation

Every year your expense base compounds:

```
Expense at Year y = baseMonthlyExpense × (1 + inflationRate)^y × 12
```

If a **lifestyle change event** is set at year `n`, the base resets to the new amount from year `n` onward, and inflation compounds from there.

### EMI Planner

EMIs are treated as **fixed outflows** — they do not inflate. Each EMI entry has:
- `label` — name (e.g. "Home Loan")
- `amount` — monthly payment in ₹
- `from_year` / `to_year` — active year range (inclusive)

```
EMI contribution at Year y = Σ (amount × 12) for each EMI where from_year ≤ y ≤ to_year
```

When the loan is paid off (`to_year` passes), the EMI drops to zero automatically — improving your surplus and accelerating freedom.

**Presets:** Home Loan, Car Loan, Ed Loan, Top-up Loan.

### Income Change Events

At any future year, you can hard-reset monthly income (job change, promotion, job loss, career break). Income grows at the configured rate from the new base after each reset. Multiple events are chained in chronological order.

**Presets:** Job Change, Promotion, Job Loss, Freelance, Early Retire.

### Lifestyle Change Events

At any future year, reset monthly expense to a new base (move to smaller city, own house / no rent, kids grow up). The % field shows how the new expense compares to what inflation alone would have produced at that year — so **0% = lifestyle unchanged, only inflation**.

**Presets:** Move to smaller city, Own house / no rent, Kids grow up, Married, Career break.

### Big Expense Planner

Future one-off large costs subtracted from your corpus in the year they occur:
- Wedding, Child's Education, Medical Fund, Car, Home Down Payment, World Trip, Alimony, etc.

These do **not** inflate — enter the future cost in today's approximate rupees.

### Big Income Planner

Future one-off windfalls added to your corpus:
- Inheritance, Property Sale, Stock Windfall, Retirement PF, Side Business, Alimony, etc.

---

## Charts Explained

### Chart 1 — Net Worth vs Expenses

**What it shows:** Your net worth trajectory over the full projection horizon, starting from your current net worth. The surplus (income − expenses) is invested and compounds annually.

- **Blue area** — Net worth from today
- **Orange line** — Annual expense (growing with inflation + EMIs in active years)
- **Red dashed vertical** — Freedom year: the point where `netWorth × returnRate ≥ annualExpense`
- **Required Corpus badge** — Lump sum needed right now to sustain your lifestyle for the chosen horizon

A negative start means you're in debt today — the income surplus will pay it down over time before building wealth.

### Chart 2 — 9 Scenarios

**What it shows:** Your net worth projected across **9 simultaneous futures** using a fixed grid:

| Returns → | 6% Inflation | 7% Inflation | 8% Inflation |
|---|---|---|---|
| **10% return** | 🟥 solid | 🟥 dashed | 🟥 dotted |
| **11% return** | 🟩 solid | 🟩 dashed | 🟩 dotted |
| **12% return** | 🟦 solid | 🟦 dashed | 🟦 dotted |

All 9 lines start from your current net worth. Lines dipping below ₹0 mean corpus runs out before the horizon under those conditions. Use this to stress-test your plan — if even the pessimistic lines hold positive, you're in strong shape.

### Chart 3 — Expense-Only Corpus

**What it shows:** A **worst-case retirement model** — assume you earn no regular income from today. What lump sum do you need to fund all expenses (lifestyle + EMIs + big expenses) for the full horizon, depleting to exactly ₹0?

- **Blue area** — Corpus balance depleting year by year
- **Orange line** — Annual expense (inflation + EMIs)
- Big income windfalls slow depletion; big expenses accelerate it

This is income-independent — useful for planning an early-retirement corpus or a career-break fund.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React 19 |
| **Build Tool** | Vite 5 |
| **Styling** | Tailwind CSS 3 |
| **Charts** | Recharts 3 |
| **UI Primitives** | Headless UI 2 |
| **Testing** | Vitest 4 + Testing Library + happy-dom |
| **Linting** | ESLint 9 with react-hooks + react-refresh plugins |
| **Hosting** | Azure Static Web Apps |
| **CI/CD** | GitHub Actions |
| **Language** | JavaScript (ESM), JSX |
| **Node** | 20 |

---

## Project Structure

```
FinancialFreedomCalculator/
├── .github/
│   └── workflows/
│       └── azure-static-web-apps.yml   # CI/CD pipeline
├── frontend/
│   ├── public/
│   │   ├── og-image.png                # 1200×630 Open Graph social image
│   │   ├── robots.txt
│   │   └── sitemap.xml
│   ├── src/
│   │   ├── components/
│   │   │   ├── BigExpensePlanner.jsx   # One-off future expense editor
│   │   │   ├── BigIncomePlanner.jsx    # One-off future windfall editor
│   │   │   ├── Charts.jsx             # All 3 projection charts
│   │   │   ├── FormulaExplainer.jsx   # Step-by-step corpus formula breakdown
│   │   │   ├── InfoTip.jsx            # Reusable ℹ tooltip component
│   │   │   ├── InputPanel.jsx         # Main left-panel input form
│   │   │   ├── InsightCards.jsx       # Summary stat cards
│   │   │   ├── LoginGate.jsx          # Optional access-code gate
│   │   │   ├── ResultsTable.jsx       # Year-by-year data table
│   │   │   └── ShareBar.jsx           # Share/copy URL bar
│   │   ├── hooks/
│   │   │   └── useCalculator.js       # Central state, calculations, persistence
│   │   ├── utils/
│   │   │   ├── calc.js                # Pure financial math functions
│   │   │   ├── format.js              # Indian number / currency formatters
│   │   │   ├── storage.js             # localStorage save/load/clear
│   │   │   └── url.js                 # URL state encode/decode (shareable links)
│   │   ├── __tests__/
│   │   │   ├── calc.test.js           # Unit tests for calc functions
│   │   │   ├── components.test.jsx    # Component render tests
│   │   │   └── format.test.js         # Formatter unit tests
│   │   ├── App.jsx                    # Root layout, header, routing
│   │   └── main.jsx                   # React entry point
│   ├── index.html                     # SEO meta, OG tags, JSON-LD, GA, Clarity
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
├── start.sh                           # Convenience: start dev server
├── run_tests.sh                       # Convenience: run tests
└── README.md
```

### Key Modules

**`calc.js`** — All pure financial math, no React:
- `annualExpense(y, base, inflation)` — inflated expense at year y
- `annualExpenseWithResets(y, ...)` — inflated expense respecting lifestyle resets
- `annualEmiAtYear(y, emis)` — flat EMI sum for active loans at year y
- `annualIncome / annualIncomeWithResets` — income with growth + resets
- `calcRequiredCorpus(inputs)` — DCF sum of all future expenses
- `calcExpenseOnlyCorpus(inputs)` — corpus ignoring regular income
- `simulateNetWorth(inputs)` — year-by-year net worth projection
- `financialFreedomYear(...)` — first year net worth × return ≥ expenses
- `incomeCrossoverYear(...)` — first year income > expenses (simpler milestone)

**`useCalculator.js`** — Central React hook:
- Persists state to/from localStorage on every change (debounced)
- Merges loaded state with `DEFAULT_STATE` (forward-compatible with new fields)
- Exposes addEmi / updateEmi / removeEmi, addExpenseReset / updateExpenseReset, etc.
- Debounces heavy chart recalculations by 300 ms

**`storage.js`** — Schema versioned (`v: 1`). If schema version mismatches, data is wiped to prevent stale-state crashes. New fields always have defaults via `DEFAULT_STATE` merge.

**`url.js`** — Full input state serialised into URL search params. EMIs, resets, big expenses/incomes are JSON-encoded. Shareable links work without any backend.

---

## Local Development

### Prerequisites

- Node.js ≥ 20
- npm ≥ 9

### Setup

```bash
git clone https://github.com/kaushal087/FinanceCalculator.git
cd FinancialFreedomCalculator/frontend
npm install
npm run dev
```

The dev server starts at **http://localhost:3000** with HMR.

### Optional: Access Code Gate

If you want to lock the app behind an access code during development:

```bash
# frontend/.env.local  (never committed)
VITE_ACCESS_CODE=your_secret_code
```

Leave it unset to skip the gate entirely.

---

## Testing

Tests use **Vitest** with **happy-dom** (fast DOM emulation) and **Testing Library**:

```bash
cd frontend
npm test           # run all tests once
npm run test:ui    # open interactive Vitest UI in browser
```

Test files live in `src/__tests__/`:

| File | What it tests |
|---|---|
| `calc.test.js` | All pure financial math functions with edge cases |
| `format.test.js` | Indian number/currency formatters |
| `components.test.jsx` | Smoke-render tests for key components |

Tests are also run automatically in CI before every deployment (see GitHub Actions below).

---

## Build

```bash
cd frontend
npm run build
```

Outputs to `frontend/dist/`. Vite bundles and minifies everything — React, Recharts, Tailwind (purged), all components — into a single JS bundle.

```bash
npm run preview    # serve the dist/ folder locally to verify the production build
```

---

## Deployment

### Branch Strategy

| Branch | Purpose |
|---|---|
| `js-only` | Active development branch |
| `azure-deploy` | Production branch — pushes here trigger live deployment |

**Workflow to deploy:**

```bash
# 1. Commit and merge your work to azure-deploy
git checkout azure-deploy
git merge js-only --no-edit
git push origin azure-deploy
```

GitHub Actions picks up the push within seconds.

### GitHub Actions CI/CD

File: `.github/workflows/azure-static-web-apps.yml`

**Trigger:** Any push to `azure-deploy` branch.

**Pipeline steps:**

1. **Checkout** — full repo clone
2. **Setup Node 20** — with npm cache keyed on `frontend/package-lock.json`
3. **`npm ci`** — clean install of exact locked dependencies
4. **`npm test`** — runs Vitest; deployment aborts if tests fail
5. **`npm run build`** — Vite production build (injects `VITE_ACCESS_CODE` secret if set)
6. **Azure Static Web Apps Deploy** — uploads `frontend/dist/` directly to Azure

The `skip_app_build: true` flag tells Azure not to re-build (we already built in step 5), and `app_location: frontend/dist` points directly at pre-built output.

### Required Secrets

Set these in **GitHub → Settings → Secrets → Actions**:

| Secret | Required | Description |
|---|---|---|
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | ✅ Yes | Deployment token from Azure Static Web Apps resource |
| `VITE_ACCESS_CODE` | ❌ Optional | Access code to gate the app; omit to disable the gate |

To get the Azure token: Azure Portal → your Static Web Apps resource → **Manage deployment token**.

### Manual Deploy (without CI)

```bash
cd frontend
npm run build
# Then push dist/ to Azure manually via the Azure CLI or portal upload
```

---

## Privacy

All calculations run **entirely in your browser**.

- No data is ever sent to a server
- State is persisted only in your browser's `localStorage` under the key `ffcalc_state`
- Clearing browser data / localStorage wipes all saved inputs
- Shareable URLs encode your inputs in the URL — only share if you're comfortable with that
