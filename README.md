# Finance Calculator

An interactive financial-independence planning tool built with React. Model how income growth, inflation, investment returns, changing life circumstances, and one-time financial events affect your projected net worth and the corpus needed to fund future expenses.

The application is designed around a framework-independent financial calculation engine: projections and present-value estimates run synchronously in the browser, without an application server or third-party calculation API.

## Financial modeling

- **Discounted cash-flow corpus estimates:** project future expenses and income across a configurable horizon, discount annual net cash flows to present value, and report a required corpus and a 20% safety-buffer estimate.
- **Inflation and income scenarios:** model compounding percentage-based income growth or fixed annual raises alongside inflation-adjusted expenses.
- **Life-event planning:** schedule changes to recurring expenses and add dated one-time expenses or windfalls. One-time events are incorporated at present value.
- **Year-by-year projections:** simulate investment growth, withdrawals, cash flow, and future corpus balances; estimate when investment returns may cover expenses using the real return after inflation.
- **Sensitivity analysis:** compare corpus estimates across a 5-by-5 grid of investment-return and inflation assumptions.
- **Interactive visualizations:** explore net-worth, expenses, and corpus projections using responsive charts with year-level detail.

The projections are estimates based on simplified assumptions, not personalized financial advice.

## Technical highlights

- **Reusable calculation core:** pure JavaScript functions separate financial rules from React, making core math independently testable and easier to reuse.
- **Stateful planning experience:** React hooks coordinate calculator inputs, derived results, and debounced chart updates while keeping direct calculations synchronous.
- **Persistent and shareable scenarios:** save inputs in browser `localStorage`, encode scenarios into shareable URLs, and copy a readable summary of results.
- **Automated quality checks and delivery:** Vitest tests run in GitHub Actions before Vite builds and deploys the frontend to Azure Static Web Apps.
- **Frontend stack:** React, Vite, Tailwind CSS, Recharts, and Vitest.

## Run locally

Prerequisites: Node.js 22.12 or later on the 22.x line (or Node.js 24 LTS) and npm.

```sh
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Test and build

From `frontend/`, after installing dependencies:

```sh
npm test
npm run build
```

The production build is written to `frontend/dist/`. From the repository root, run `bash run_tests.sh` to execute the frontend test suite.

## Deployment and configuration

The [Azure Static Web Apps workflow](.github/workflows/azure-static-web-apps.yml) installs locked dependencies, runs tests, builds the frontend, and deploys pushes to `main`. Configure `AZURE_STATIC_WEB_APPS_API_TOKEN` as a GitHub Actions secret for deployment.

`VITE_ACCESS_CODE` enables an optional browser-side gate. Because Vite embeds client-side environment values in the built JavaScript, this gate is **not authentication** and must not be used to protect confidential data.

## Privacy

Calculator inputs are stored in browser `localStorage`. Shared URLs encode the scenario inputs, and copied summaries can contain financial figures; review them before sharing.

## License

This project is released under the [MIT License](LICENSE).
