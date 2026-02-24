#!/bin/bash
set -e
npx esbuild src/visualizer.ts --bundle --format=iife --outfile=dist/bundle.js --target=es2020
python3 -c "
tmpl = open('dist/template.html').read()
bundle = open('dist/bundle.js').read()
print(tmpl.replace('BUNDLE_PLACEHOLDER', bundle))
" > ordinal-visualizer.html
echo "Built ordinal-visualizer.html ($(wc -c < ordinal-visualizer.html) bytes)"
