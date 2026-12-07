#!/bin/sh
# shot.sh <ghar.html> <query> <out.png> [width] [height]   (maintainer tool: needs Google Chrome)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
F="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
"$CHROME" --headless=new --disable-gpu-sandbox --use-angle=metal --enable-webgl --ignore-gpu-blocklist --hide-scrollbars \
  --user-data-dir="${TMPDIR:-/tmp}/naksha-shot-profile" --window-size="${4:-1080},${5:-1920}" \
  --force-device-scale-factor=1 --virtual-time-budget=4000 --screenshot="$3" "file://$F?$2" >/dev/null 2>&1
