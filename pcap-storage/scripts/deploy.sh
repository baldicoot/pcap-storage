#!/bin/bash
# Deployment script - builds frontend and starts production server

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== Deploying PCAP Storage ==="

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
