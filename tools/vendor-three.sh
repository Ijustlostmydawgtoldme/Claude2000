#!/bin/sh
# Rebuilds js/vendor/three.bundle.js (three.js r170 as one classic script, so the game also runs from a double-clicked index.html)
set -e
cd "$(mktemp -d)" && npm init -y >/dev/null && npm i three@0.170.0 esbuild >/dev/null
echo "export * from 'three'; export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';" > entry.js
npx esbuild entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline --outfile="$OLDPWD/js/vendor/three.bundle.js"
