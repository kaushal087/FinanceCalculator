#!/usr/bin/env bash
# Run all tests (frontend only — calculations are client-side)
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "════════════════════════════════════════════"
echo "  🧪 Financial Freedom Calculator — Tests"
echo "════════════════════════════════════════════"

# Frontend tests (covers all calculation logic via calc.js)
echo ""
echo "▶  Running React/Vitest frontend tests..."
cd "$ROOT/frontend"
npm test
echo "✅ Frontend tests passed!"

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ All tests passed!"
echo "════════════════════════════════════════════"
