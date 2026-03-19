#!/usr/bin/env bash
set -e

echo ""
echo "  ========================================"
echo "    Nexus DS — Data Science Workbench"
echo "  ========================================"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "  [ERROR] Node.js is not installed."
    echo "  Please install it from https://nodejs.org/"
    echo ""
    exit 1
fi

# Navigate to script directory (handles double-click from file manager)
cd "$(dirname "$0")"

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "  Installing dependencies..."
    echo ""
    npm install
    echo ""
fi

echo "  Starting Nexus DS..."
echo "  The app will open in your browser shortly."
echo ""
echo "  Press Ctrl+C to stop the server."
echo ""

# Open browser after a short delay (background)
(sleep 3 && {
    if command -v xdg-open &> /dev/null; then
        xdg-open "http://localhost:5173"       # Linux
    elif command -v open &> /dev/null; then
        open "http://localhost:5173"            # macOS
    fi
}) &

# Start dev server
npm run dev
