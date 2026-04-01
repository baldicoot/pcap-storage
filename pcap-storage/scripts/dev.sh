#!/bin/bash
# Development startup script - runs both backend and frontend servers

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== Starting PCAP Storage Development Servers ==="

# Function to cleanup on exit
cleanup() {
    echo "Shutting down servers..."
    if [ ! -z "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null || true
    fi
    if [ ! -z "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null || true
    fi
}

trap cleanup EXIT

# Start Backend (in virtual environment)
cd "$PROJECT_DIR"
if [ ! -d "venv" ]; then
    echo "Backend not set up. Running setup..."
    bash "$SCRIPT_DIR/setup_backend.sh"
fi

source venv/bin/activate
echo "Starting Backend server on http://0.0.0.0:8000 ..."
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

# Start Frontend
cd "$PROJECT_DIR/frontend"
echo "Starting Frontend server on http://0.0.0.0:5173 ..."
npm run dev -- --host 0.0.0.0 &
FRONTEND_PID=$!

echo ""
echo "=== Development servers running ==="
echo "Backend:  http://localhost:8000"
echo "Frontend: http://localhost:5173"
echo "API Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop all servers"

# Wait for either process to exit
wait $BACKEND_PID $FRONTEND_PID
