#!/usr/bin/env bash
# Run all tests (frontend only — calculations are pure JS)
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "════════════════════════════════════════════"
echo "  🧪 Financial Freedom Calculator — Tests"
echo "════════════════════════════════════════════"

echo ""
echo "▶  Running frontend tests..."
cd "$ROOT/frontend"
npm test
echo "✅ Frontend tests passed!"

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ All tests passed!"
echo "════════════════════════════════════════════"
