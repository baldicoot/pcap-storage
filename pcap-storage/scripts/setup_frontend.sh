#!/bin/bash
# Frontend setup script - installs dependencies

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
FRONTEND_DIR="$PROJECT_DIR/frontend"

cd "$FRONTEND_DIR"

echo "=== Setting up Frontend ==="

# Install dependencies
echo "Installing npm dependencies..."
npm install

echo "=== Frontend setup complete ==="
