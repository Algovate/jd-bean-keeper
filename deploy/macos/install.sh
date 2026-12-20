#!/usr/bin/env bash
# Install/reload the per-user LaunchAgent. No sudo required.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)"
LABEL="dev.jdbeankeeper.daily"
TEMPLATE="$ROOT/deploy/macos/daily.plist.template"
DEST="$HOME/Library/LaunchAgents/$LABEL.plist"
UID_NUM="$(id -u)"

mkdir -p "$HOME/Library/LaunchAgents" "$HOME/.local/state/jd-bean-keeper/logs"
node "$ROOT/scripts/render-plist.mjs" "$ROOT" "$HOME" "$LABEL" "$TEMPLATE" "$DEST"
plutil -lint "$DEST" >/dev/null

launchctl bootout "gui/$UID_NUM/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$UID_NUM" "$DEST"
launchctl enable "gui/$UID_NUM/$LABEL"

echo "Installed LaunchAgent: $LABEL"
echo "Next run: daily at 09:07 local time (Asia/Shanghai)."
echo "Digest: $HOME/.local/state/jd-bean-keeper/reports/latest.md"
