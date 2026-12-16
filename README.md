# Finance Calculator

Estimate how much you need invested to cover your living expenses and see how your net worth could change over time. The calculator uses Indian rupees (INR) and runs entirely in your browser, with no backend or API key required for local use.

## What you can model

- Project income, expenses, and net worth using assumptions about salary growth, inflation, and investment returns.
- Schedule changes to recurring income or expenses, and add one-time costs or windfalls.
- Compare net-worth scenarios, explore the estimated corpus needed for financial independence, and see how the estimate is calculated.
- Share a scenario as a link or copy a plain-text summary.

## Run locally

Use Node.js 22.12 or later on the 22.x line (or Node.js 24 LTS) and npm.

```sh
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No access code is required unless you configure one.

## Test and build

From `frontend/`, after installing dependencies:

```sh
npm test
npm run build
```

The production build is written to `frontend/dist/`. From the repository root, `bash run_tests.sh` also runs the frontend test suite.

## Privacy and deployment

Inputs are saved in your browser's local storage. Shared links include your inputs in the URL, and copied summaries can include financial figures. Only share either with people you want to have that information.

The [Azure Static Web Apps workflow](.github/workflows/azure-static-web-apps.yml) tests, builds, and deploys pushes to `main`. It reads the deployment token from the `AZURE_STATIC_WEB_APPS_API_TOKEN` GitHub Actions secret.

The optional `VITE_ACCESS_CODE` enables a browser-only gate. Vite embeds its value in the built JavaScript, so it is not authentication. Do not rely on it to protect private data or reuse a real password as the code.

## Disclaimer

Projections are estimates based on your inputs and simplified assumptions. This tool is for educational purposes and does not provide financial, tax, or investment advice.
