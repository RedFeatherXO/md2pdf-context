#!/bin/bash
set -e

echo ""
echo "md2pdf-context Installer (Linux/macOS)"
echo "======================================="
echo ""

# ── Node.js Check ─────────────────────────────────────────────────────────────
if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js not found!"
    echo "Please install from https://nodejs.org or via your package manager:"
    echo "  Ubuntu/Debian: sudo apt install nodejs npm"
    echo "  macOS:         brew install node"
    exit 1
fi
NODE_VER=$(node --version)
echo "[1/3] Node.js $NODE_VER: OK"

# ── npm install ───────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."

echo "[2/3] Installing dependencies..."
npm install
echo "[2/3] Dependencies installed: OK"

# ── Make CLI executable ───────────────────────────────────────────────────────
chmod +x bin/cli.js

# ── System-wide symlink ───────────────────────────────────────────────────────
BIN_PATH="/usr/local/bin/md2pdf"
CLI_PATH="$SCRIPT_DIR/../bin/cli.js"

if [ -w "/usr/local/bin" ]; then
    ln -sf "$CLI_PATH" "$BIN_PATH"
    echo "[3/3] Symlink created at $BIN_PATH: OK"
else
    echo "[3/3] Creating symlink (sudo required)..."
    sudo ln -sf "$CLI_PATH" "$BIN_PATH"
    echo "[3/3] Symlink created at $BIN_PATH: OK"
fi

# ── Desktop Integration (Linux only) ─────────────────────────────────────────
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    DESKTOP_FILE="$HOME/.local/share/nautilus/scripts/Convert to PDF"
    mkdir -p "$(dirname "$DESKTOP_FILE")"

    cat > "$DESKTOP_FILE" << 'EOF'
#!/bin/bash
for f in "$@"; do
    md2pdf "$f"
done
EOF
    chmod +x "$DESKTOP_FILE"
    echo ""
    echo "  Nautilus (Files) right-click script installed."
    echo "  Right-click a .md file -> Scripts -> 'Convert to PDF'"
fi

# ── macOS Services (optional hint) ───────────────────────────────────────────
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo ""
    echo "  macOS: You can use md2pdf from the terminal:"
    echo "  md2pdf yourfile.md"
    echo ""
    echo "  For Finder right-click, create an Automator Quick Action:"
    echo "  https://github.com/yourusername/md2pdf-context#macos"
fi

echo ""
echo "============================================"
echo "  Installation complete!"
echo ""
echo "  Usage:"
echo "  md2pdf file.md"
echo "  md2pdf folder/"
echo "  md2pdf *.md --theme dark"
echo "  md2pdf file.md --toc --format A3"
echo "============================================"
echo ""
