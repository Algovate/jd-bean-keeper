#!/usr/bin/env bash
# Remove the LaunchAgent. Runtime data under ~/.local/state/jd-bean-keeper/ is left untouched.
set -euo pipefail

LABEL="dev.jdbeankeeper.daily"
UID_NUM="$(id -u)"
DEST="$HOME/Library/LaunchAgents/$LABEL.plist"

launchctl bootout "gui/$UID_NUM/$LABEL" 2>/dev/null || true
rm -f "$DEST"
echo "Uninstalled $LABEL"
