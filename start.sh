#!/usr/bin/env bash
# Start the Financial Freedom Calculator (backend + frontend)
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "════════════════════════════════════════════"
echo "  💰 Financial Freedom Calculator — Startup"
echo "════════════════════════════════════════════"

# 1. Start Flask backend
echo ""
echo "▶  Starting Python Flask backend on port 5000..."
cd "$ROOT/backend"
source venv/bin/activate
python app.py &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

# 2. Start Vite frontend
echo ""
echo "▶  Starting React frontend on port 3000..."
cd "$ROOT/frontend"
npm run dev &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

echo ""
echo "════════════════════════════════════════════"
echo "  ✅ App running!"
echo "  Frontend:  http://localhost:3000"
echo "  Backend:   http://localhost:5000"
echo ""
echo "  Press Ctrl+C to stop both servers."
echo "════════════════════════════════════════════"

# Wait for both
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'" EXIT
wait
