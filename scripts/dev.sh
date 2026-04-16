#!/bin/bash
# Development startup script - runs both backend and frontend servers

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== Starting PCAP Storage Development Servers ==="

# Function to check if storage path is writable
check_storage_path() {
    # Load .env file to get STORAGE_PATH
    if [ -f "$PROJECT_DIR/.env" ]; then
        STORAGE_PATH=$(grep "^STORAGE_PATH=" "$PROJECT_DIR/.env" | cut -d'=' -f2)
    fi

    # Default path if not found in .env
    STORAGE_PATH=${STORAGE_PATH:-/data/pcaps}

    # Check if directory exists
    if [ ! -d "$STORAGE_PATH" ]; then
        echo "ERROR: Storage path does not exist: $STORAGE_PATH"
        echo "Please create the directory or check your STORAGE_PATH configuration in .env"
        exit 1
    fi

    # Check if directory is writable
    if [ ! -w "$STORAGE_PATH" ]; then
        echo "ERROR: Storage path is not writable: $STORAGE_PATH"
        echo "Please grant write permissions to the current user or change STORAGE_PATH in .env"
        exit 1
    fi

    echo "Storage path check passed: $STORAGE_PATH"
}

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

# Check storage path before starting
check_storage_path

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
echo "Starting Frontend server on http://0.0.0.0:3000 ..."
npm run dev -- --host 0.0.0.0 &
FRONTEND_PID=$!

echo ""
echo "=== Development servers running ==="
echo "Backend:  http://localhost:8000"
echo "Frontend: http://localhost:3000"
echo "API Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop all servers"

# Wait for either process to exit
wait $BACKEND_PID $FRONTEND_PID
