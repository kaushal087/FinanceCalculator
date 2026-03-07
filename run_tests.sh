#!/usr/bin/env bash
# Run all tests (backend + frontend)
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "════════════════════════════════════════════"
echo "  🧪 Financial Freedom Calculator — Tests"
echo "════════════════════════════════════════════"

# Backend tests
echo ""
echo "▶  Running Python backend tests..."
cd "$ROOT/backend"
source venv/bin/activate
python -m pytest tests/ -v --tb=short
echo "✅ Backend tests passed!"

# Frontend tests
echo ""
echo "▶  Running React frontend tests..."
cd "$ROOT/frontend"
npm test
echo "✅ Frontend tests passed!"

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ All tests passed!"
echo "════════════════════════════════════════════"
