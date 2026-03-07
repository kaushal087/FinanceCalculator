#!/usr/bin/env bash
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "════════════════════════════════════════════"
echo "  🧪 Financial Freedom Calculator — Tests"
echo "════════════════════════════════════════════"

cd "$ROOT/frontend"
npm test
echo "✅ Frontend tests passed!"

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ All tests passed!"
echo "════════════════════════════════════════════"
