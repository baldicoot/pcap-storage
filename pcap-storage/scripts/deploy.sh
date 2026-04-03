#!/bin/bash
# Deployment script - builds frontend and starts production server

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== Deploying PCAP Storage ==="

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

# Check storage path before starting
check_storage_path

cd "$PROJECT_DIR"

# Build frontend
echo "Building frontend..."
cd frontend
npm run build

# Start production server
echo "Starting production server on http://0.0.0.0:8000 ..."
cd "$PROJECT_DIR"
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
