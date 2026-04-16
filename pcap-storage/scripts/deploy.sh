#!/bin/bash
# Production deployment script - builds frontend and starts production server

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== Deploying PCAP Storage ==="

# Load .env file
if [ -f "$PROJECT_DIR/.env" ]; then
    set -a
    source "$PROJECT_DIR/.env"
    set +a
else
    echo "ERROR: .env file not found at $PROJECT_DIR/.env"
    echo "Copy .env.example to .env and configure it first:"
    echo "  cp $PROJECT_DIR/.env.example $PROJECT_DIR/.env"
    exit 1
fi

# Check Python virtual environment
if [ ! -d "$PROJECT_DIR/venv" ]; then
    echo "Virtual environment not found. Running setup..."
    bash "$SCRIPT_DIR/setup_backend.sh"
fi

cd "$PROJECT_DIR"
source venv/bin/activate

# Create storage directory if not exists
STORAGE_PATH=${STORAGE_PATH:-/data/pcaps}
if [ ! -d "$STORAGE_PATH" ]; then
    echo "Creating storage directory: $STORAGE_PATH"
    mkdir -p "$STORAGE_PATH"
fi

# Check storage path is writable
if [ ! -w "$STORAGE_PATH" ]; then
    echo "ERROR: Storage path is not writable: $STORAGE_PATH"
    echo "Run: sudo chown \$(whoami) $STORAGE_PATH"
    exit 1
fi
echo "Storage path: $STORAGE_PATH"

# Run database migrations
echo "Running database migrations..."
alembic upgrade head

# Build frontend
echo "Building frontend..."
cd "$PROJECT_DIR/frontend"

# Check node_modules
if [ ! -d "node_modules" ]; then
    echo "Installing frontend dependencies..."
    npm install
fi

npm run build

if [ ! -d "$PROJECT_DIR/frontend/dist" ]; then
    echo "ERROR: Frontend build failed - dist/ directory not found"
    exit 1
fi
echo "Frontend build complete."

# Start production server
cd "$PROJECT_DIR"
WORKERS=${WORKERS:-1}
HOST=${HOST:-0.0.0.0}
PORT=${PORT:-8000}

echo ""
echo "=== Starting Production Server ==="
echo "Host:    $HOST"
echo "Port:    $PORT"
echo "Workers: $WORKERS"
echo "URL:     http://$HOST:$PORT"
echo ""
echo "WARNING: Default admin password is 'admin'. Change it immediately after first login!"
echo ""

uvicorn app.main:app --host "$HOST" --port "$PORT" --workers "$WORKERS"
