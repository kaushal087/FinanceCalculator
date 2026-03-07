#!/usr/bin/env bash
# Start the Financial Freedom Calculator (frontend only — all calculations run in the browser)
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "════════════════════════════════════════════"
echo "  💰 Financial Freedom Calculator — Startup"
echo "════════════════════════════════════════════"

# Start Vite frontend (no backend needed — calculations are client-side)
echo ""
echo "▶  Starting React frontend..."
cd "$ROOT/frontend"
npm run dev &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ App running!"
echo "  Frontend:  http://localhost:5173"
echo ""
echo "  Press Ctrl+C to stop."
echo "════════════════════════════════════════════"

trap "kill $FRONTEND_PID 2>/dev/null; echo 'Stopped.'" EXIT
wait
