#!/bin/bash
set -e

echo "=== PCAP Storage Docker Entry Point ==="

# Run database migrations
echo "Running database migrations..."
alembic upgrade head

# Initialize database (create default admin if not exists)
echo "Initializing database..."
python scripts/init_db.py

echo "Starting server..."
exec "$@"
