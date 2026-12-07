#!/bin/sh
# Maintainer step: bundles src/viewer.js + three.js into template/ghar.html (needs node + esbuild + three).
# Users of the skill never run this; they only run scripts/make.py.
set -e
cd "$(dirname "$0")/.."
: "${NODE_MODULES:?set NODE_MODULES to a node_modules folder that has esbuild and three}"
NODE_PATH="$NODE_MODULES" "$NODE_MODULES/.bin/esbuild" src/viewer.js --bundle --format=iife --minify --target=es2020 --outfile=/tmp/naksha-viewer.bundle.js --log-level=warning
python3 - <<'PY'
b=open('/tmp/naksha-viewer.bundle.js').read().replace('</script','<\\/script')
html='''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Ghar 3D</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#e9eef3}canvas{display:block;touch-action:none}</style>
</head><body>
<script>window.__PLAN__=/*PLAN*/null/*END*/;</script>
<script>'''+b+'''</script>
</body></html>
'''
open('template/ghar.html','w').write(html)
print('template/ghar.html', len(html)//1024, 'KB')
PY
